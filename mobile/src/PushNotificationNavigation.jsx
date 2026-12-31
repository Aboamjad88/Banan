import { useEffect, useRef } from 'react';
import { router, useRootNavigationState } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useKnownSession } from './StartupRulesGate';
import { notificationRoute } from './pushNotificationPolicy.mjs';
import { pushEnabled } from './pushSettings';

export function PushNotificationNavigation() {
  const navigation=useRootNavigationState();
  const session=useKnownSession();
  const last=useRef('');
  const signedIn=Boolean(session);
  useEffect(()=>{
    if(!pushEnabled)return;
    Notifications.setNotificationHandler({
      handleNotification:async notification=>{
        const allowed=signedIn&&Boolean(notificationRoute(notification.request.content.data?.kind));
        return {shouldShowBanner:allowed,shouldShowList:allowed,shouldPlaySound:allowed,shouldSetBadge:false};
      },
    });
    return ()=>Notifications.setNotificationHandler(null);
  },[signedIn]);
  useEffect(()=>{
    if(!pushEnabled||!navigation?.key||session===undefined)return;
    let active=true;
    /** @param {Notifications.NotificationResponse|null} response */
    function handle(response){
      if(!active||!response||response.actionIdentifier!==Notifications.DEFAULT_ACTION_IDENTIFIER)return;
      const id=response.notification.request.identifier;
      if(!id||id===last.current)return;
      last.current=id;
      // Never navigate to a private ID or an arbitrary URL. Always clear an
      // old tap if signed out; account-specific lists recheck server access.
      const path=notificationRoute(response.notification.request.content.data?.kind);
      if(signedIn&&path)router.push(path);
      void Notifications.clearLastNotificationResponseAsync().catch(()=>{});
    }
    const sub=Notifications.addNotificationResponseReceivedListener(handle);
    void Notifications.getLastNotificationResponseAsync().then(handle).catch(()=>{});
    return ()=>{active=false;sub.remove();};
  },[navigation?.key,session?.user.id,session===undefined,signedIn]);
  return null;
}
