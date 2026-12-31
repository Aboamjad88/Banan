import { useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { BananaButton as Button } from '../BananaButton';
import { useSession } from '../useSession';
import { backend, createRulesAcceptanceClient } from '../backend';
import { useLanguage } from '../language';
import { pushEnabled } from '../pushSettings';

export default function NotificationSettings() {
  const session=useSession();
  if (!pushEnabled || !session || Platform.OS !== 'ios') return null;
  return <Settings key={session.user.id} session={session}/>;
}
/** @param {{session: import('@supabase/supabase-js').Session}} props */
function Settings({session}) {
  const language=useLanguage(), so=language==='so';
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const pending=useRef(false);
  /** @param {boolean} enabled */
  async function change(enabled) {
    if(pending.current)return;
    pending.current=true;setBusy(true);setNotice('');
    const client=createRulesAcceptanceClient(session.access_token);
    try {
      let token=null;
      if(enabled) {
        let permission=await Notifications.getPermissionsAsync();
        if(!permission.granted) permission=await Notifications.requestPermissionsAsync();
        if(!permission.granted) {
          // Remove any earlier opt-in for this session after OS denial.
          await client.rpc('banana_push_set_device',{p_enabled:false});
          setNotice(so?'Oggolaanshaha ka fur iPhone Settings.':'Allow notifications in iPhone Settings first.');return;
        }
        const projectId=Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
        if(!projectId)throw Error('Unavailable');
        token=(await Notifications.getExpoPushTokenAsync({projectId})).data;
      }
      if(!backend)throw Error('Unavailable');
      const {data}=await backend.auth.getSession();
      if(data.session?.access_token!==session.access_token)throw Error('Session changed');
      const {error}=await client.rpc('banana_push_set_device',{p_enabled:enabled,p_token:token,p_language:language});
      if(error)throw error;
      setNotice(enabled?(so?'Ogeysiisyada waa la daaray.':'Notification preference saved.'):
        (so?'Ogeysiisyada waa la damiyey.':'Notifications turned off.'));
    } catch {setNotice(so?'Mar kale isku day.':'Could not save. Please try again.');}
    finally {pending.current=false;setBusy(false);}
  }
  return <ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.heading}>{so?'Ogeysiisyada':'Notifications'}</Text>
    <Text style={styles.copy}>{so?'Hel ogeysiisyada fariimaha iyo alaabta. Fariimahaaga gaarka ah laguma muujin doono ogeysiiska.':'Get alerts for messages and listing updates. Your private message text will not appear in alerts.'}</Text>
    <Button variant="primary" title={so?'Daar ogeysiisyada':'Turn on notifications'} disabled={busy} onPress={()=>change(true)}/>
    <Button title={so?'Dami ogeysiisyada':'Turn off notifications'} disabled={busy} onPress={()=>change(false)}/>
    {notice?<Text accessibilityRole="alert">{notice}</Text>:null}
  </ScrollView>;
}
const styles=StyleSheet.create({content:{padding:20,gap:16},heading:{fontSize:28,fontWeight:'700',color:'#184b35'},copy:{fontSize:16,color:'#52635b'}});
