import React from 'react';
import type { LatLng } from '../core/devCourses';
import { CourseMap } from '../ui';

// react-native-maps는 웹을 지원하지 않아서 웹에서는 개략도를 보여 준다.
export function CourseRouteMap(_: { route: LatLng[]; still?: boolean }) {
  return <CourseMap />;
}
