import { useCallback, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { backend, backendUrl, createRulesAcceptanceClient } from './backend';
import { growthMetricsEnabled, metricArgs, readMetrics } from './growthMetrics';
import { BananaButton as Button } from './BananaButton';
import { useLanguage, t } from './language';

export const metricsEnabled = growthMetricsEnabled(backendUrl, process.env.EXPO_PUBLIC_BANANA_GROWTH_METRICS);
/** @param {{listingId:string,session:import("@supabase/supabase-js").Session|null,owner:boolean,sold:boolean}} props */
export function GrowthMetricsPanel({ listingId, session, owner, sold }) {
  useLanguage();
  const token = session?.access_token;
  const [metrics,setMetrics] = useState(/** @type {import("./growthMetrics").GrowthMetrics|null} */(null));
  const [stars,setStars] = useState(0);
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const pending=useRef(false);
  const generation=useRef(0);
  const client=useCallback(()=>token?createRulesAcceptanceClient(token):backend,[token]);
  const refresh=useCallback(async (/** @type {number} */ current)=>{
    const api=client();
    if (!api) return;
    const {data,error}=await api.rpc('banana_growth_metrics',metricArgs('stats',listingId));
    if (current===generation.current) setMetrics(error?null:readMetrics(data));
  },[client,listingId]);
  useFocusEffect(useCallback(()=>{
    if (!metricsEnabled) return;
    const current=++generation.current;
    setMetrics(null);setNotice('');setStars(0);
    void (async()=>{
      try {
        const api=client();
        if(token&&!owner&&api) await api.rpc('banana_growth_metrics',metricArgs('view',listingId));
        if(current===generation.current) await refresh(current);
      }catch{/* Optional metrics must never stop browsing. */}
    })();
    return ()=>{generation.current++;};
  },[client,listingId,token,owner,refresh]));
  /** @param {string} action @param {{stars?:number,price?:number}} [options] */
  async function act(action,options={}){
    if(!token||pending.current||!metricsEnabled)return;
    const current=generation.current;pending.current=true;setBusy(true);setNotice('');
    try{
      const api=client();if(!api)throw Error();
      const {data,error}=await api.rpc('banana_growth_metrics',metricArgs(action,listingId,options));
      if(error||data?.ok!==true)throw Error();
      if(current===generation.current){setStars(0);await refresh(current);}
    }catch{if(current===generation.current)setNotice('Could not update. Try again.');}
    finally{pending.current=false;setBusy(false);}
  }
  if(!metricsEnabled||!metrics)return null;
  return <View style={styles.card}>
    <Text style={styles.heading}>{t('Seller activity')}</Text>
    <Text>{metrics.views} {t('Signed-in daily views in the last 30 days')}</Text>
    {metrics.rating!==null?<Text>★ {metrics.rating.toFixed(1)} / 5 · {metrics.buyers} {t('Interaction reviewers')}</Text>:<Text>{t('Not enough seller ratings yet')}</Text>}
    <Text>{metrics.minutes!==null ? (metrics.minutes===0?t('Usually replies within 15 minutes'):t('Typical response in minutes')+': '+Math.max(15,metrics.minutes)):t('Not enough response data yet')}</Text>
    {!!token&&!owner&&!sold&&<Button title={t(metrics.watching?'Stop price alerts':'Watch for a lower price')} disabled={busy} onPress={()=>act(metrics.watching?'unwatch':'watch')}/>}
    {!!token&&metrics.canRate&&<>
      <Text>{t('Rate your interaction (not a verified purchase)')}</Text>
      <View style={styles.stars}>{[1,2,3,4,5].map(n=><Button key={n} title={String(n)} selected={stars===n} disabled={busy} onPress={()=>setStars(n)}/>)}</View>
      <Button title={t('Submit rating for review')} disabled={!stars||busy} onPress={()=>act('rate',{stars})}/>
    </>}
    {!!token&&metrics.myRating==='pending'&&<Text>{t('Your rating is awaiting moderation.')}</Text>}
    {!!token&&metrics.myRating&&['pending','approved'].includes(metrics.myRating)&&<Button title={t('Withdraw my rating')} disabled={busy} onPress={()=>act('withdraw_rating')}/>}
    {notice?<Text accessibilityRole="alert">{t(notice)}</Text>:null}
  </View>;
}
const styles=StyleSheet.create({card:{backgroundColor:'#fff',borderColor:'#dce3dd',borderWidth:1,borderRadius:12,padding:14,gap:10},heading:{fontWeight:'700',fontSize:18,color:'#173b2b'},stars:{flexDirection:'row',flexWrap:'wrap',gap:4}});
