import { firebaseConfig, fcmVapidKey } from './firebase.config';

export const environment = {
  production: true,
  firebase: firebaseConfig,
  vapidKey: fcmVapidKey
};
