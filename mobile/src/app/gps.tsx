import React from 'react';
import { Redirect } from 'expo-router';
import { GpsScreen } from '../screens/Gps';

// 네이티브 GPS 측정 화면. 개발 빌드에서만 열리고, 배포 빌드에서는 홈으로 보낸다.
export default function GpsRoute() {
  return __DEV__ ? <GpsScreen /> : <Redirect href="/" />;
}
