import { useCallback,useState,useRef } from 'react';
import { ScrollView,Text,View,StyleSheet } from 'react-native';
import { router,useFocusEffect } from 'expo-router';
import { useKnownSession } from '../StartupRulesGate';
import { createRulesAcceptanceClient,priceLabel } from '../backend';
import { metricsEnabled } from '../GrowthMetricsPanel';
import { metricArgs,readAlerts,readWatches } from '../growthMetrics';
import { BananaButton as Button } from '../BananaButton';
import { t,useLanguage } from '../language';
export default function PriceAlerts(){
  useLanguage();
  const session=useKnownSession();
  if(!metricsEnabled)return <Text>{t('Price alerts are not available yet.')}</Text>;
  if(session===undefined)return <Text>{t('Loading listings…')}</Text>;
  if(!session)return <View><Text>{t('Sign in to see price alerts.')}</Text><Button title={t('Sign in')} onPress={()=>router.push('/account')}/></View>;
  return <Alerts key={session.user.id} token={session.access_token}/>;
}
/** @param {{token:string}} props */
function Alerts({token}){
  useLanguage();
  const [alerts,setAlerts]=useState(/** @type {import("../growthMetrics").PriceAlert[]} */([]));
  const [watches,setWatches]=useState(/** @type {import("../growthMetrics").PriceWatch[]} */([]));
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const version=useRef(0),pending=useRef(false);
  const refresh=useCallback(async(/** @type {number} */ v)=>{
    const c=createRulesAcceptanceClient(token);
    const [a,w]=await Promise.all([c.rpc('banana_growth_metrics',metricArgs('alerts')),c.rpc('banana_growth_metrics',metricArgs('watches'))]);
    if(v!==version.current)return;
    if(a.error||w.error)throw Error();
    setAlerts(readAlerts(a.data));setWatches(readWatches(w.data));setNotice('');
  },[token]);
  useFocusEffect(useCallback(()=>{
    const v=++version.current;setAlerts([]);setWatches([]);setNotice('Loading listings…');
    void refresh(v).catch(()=>{if(v===version.current)setNotice('Could not update. Try again.');});
    return ()=>{version.current++;};
  },[refresh]));
  /** @param {string} action @param {string} id @param {number} [price] */
  async function change(action,id,price){
    if(pending.current)return;pending.current=true;setBusy(true);const v=version.current;
    try{const c=createRulesAcceptanceClient(token);const {error,data}=await c.rpc('banana_growth_metrics',metricArgs(action,id,{price}));
      if(error||data?.ok!==true)throw Error();await refresh(v);
    }catch{if(v===version.current)setNotice('Could not update. Try again.');}
    finally{pending.current=false;setBusy(false);}
  }
  return <ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.heading}>{t('Price alerts')}</Text>
    <Text>{t('These alerts are shown in the app when you check this screen.')}</Text>
    {notice?<Text accessibilityRole="alert">{t(notice)}</Text>:null}
    {!notice&&!alerts.length?<Text>{t('No new price drops.')}</Text>:null}
    {alerts.map(a=><View key={a.listing_id} style={styles.card}>
      <Text style={styles.heading}>{a.title}</Text><Text>{priceLabel(a.previous_price)} → {priceLabel(a.current_price)}</Text>
      <Button title={t('Open listing')} onPress={()=>router.push({pathname:'/listings/[id]',params:{id:a.listing_id}})}/>
      <Button title={t('Mark price drop as seen')} disabled={busy} onPress={()=>change('ack',a.listing_id,Number(a.current_price))}/>
    </View>)}
    <Text style={styles.heading}>{t('Watched listings')}</Text>
    {watches.map(w=><View key={w.listing_id} style={styles.card}><Text>{w.available?w.title:t('This listing is unavailable.')}</Text>
      <Button title={t('Stop price alerts')} disabled={busy} onPress={()=>change('unwatch',w.listing_id)}/>
    </View>)}
    <Button title={t('Refresh listings')} disabled={busy} onPress={()=>{const v=++version.current;void refresh(v).catch(()=>{if(v===version.current)setNotice('Could not update. Try again.');});}}/>
  </ScrollView>;
}
const styles=StyleSheet.create({content:{padding:18,gap:14,flexGrow:1},heading:{fontWeight:'700',fontSize:20,color:'#173b2b'},card:{padding:12,gap:8,backgroundColor:'#fff',borderRadius:10,borderWidth:1,borderColor:'#dce3dd'}});
