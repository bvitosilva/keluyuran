import { Capacitor } from '@capacitor/core';
const q = new URLSearchParams(location.search);
/** Android app features (profile, Tempatku, favorites, Kelola Data). `?android=1` previews them in a browser. */
export const isApp = Capacitor.isNativePlatform() || q.get('android') === '1';
export const previewHour = q.get('jam') ? Number(q.get('jam')) : null;
