import { firebaseConfig, fcmVapidKey } from './firebase.config';

export const environment = {
  production: false,
  firebase: firebaseConfig,
  vapidKey: fcmVapidKey
};
