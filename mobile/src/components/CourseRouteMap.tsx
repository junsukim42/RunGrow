import React, { useRef } from 'react';
import MapView, { Marker, Polyline } from 'react-native-maps';
import type { LatLng } from '../core/devCourses';
import { colors } from '../theme';

// 코스 경로를 지도에 그린다. iOS는 Apple 지도, Android는 Google 지도.
// still: 카드 안 미리보기처럼 지도가 터치를 가로채지 않아야 할 때
export function CourseRouteMap({ route, still = false }: { route: LatLng[]; still?: boolean }) {
  const map = useRef<MapView>(null);
  if (route.length < 2) return null;
  const start = route[0];
  const end = route.at(-1)!;
  const lats = route.map(point => point.latitude);
  const lons = route.map(point => point.longitude);
  const initialRegion = {
    latitude: (Math.min(...lats) + Math.max(...lats)) / 2,
    longitude: (Math.min(...lons) + Math.max(...lons)) / 2,
    latitudeDelta: Math.max(Math.max(...lats) - Math.min(...lats), 0.005) * 1.3,
    longitudeDelta: Math.max(Math.max(...lons) - Math.min(...lons), 0.005) * 1.3,
  };
  const fit = () => map.current?.fitToCoordinates(route, { edgePadding: { top: 32, right: 32, bottom: 32, left: 32 }, animated: false });
  return <MapView
    ref={map}
    testID="course-route-map"
    accessibilityLabel="러닝 코스 지도"
    style={{ width: '100%', aspectRatio: 302 / 200, borderRadius: 18 }}
    initialRegion={initialRegion}
    onMapReady={fit}
    pointerEvents={still ? 'none' : 'auto'}
    scrollEnabled={!still}
    zoomEnabled={!still}
    rotateEnabled={false}
    pitchEnabled={false}
    toolbarEnabled={false}
  >
    <Polyline coordinates={route} strokeColor={colors.blue} strokeWidth={4} lineJoin="round" lineCap="round" />
    <Marker coordinate={start} title="출발" pinColor={colors.green} />
    {(end.latitude !== start.latitude || end.longitude !== start.longitude) && <Marker coordinate={end} title="도착" pinColor={colors.pink} />}
  </MapView>;
}
