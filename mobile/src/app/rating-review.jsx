import { useCallback, useRef, useState } from 'react';
import { Alert, AppState, ScrollView, Text, View, StyleSheet } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { useKnownSession } from '../StartupRulesGate';
import { createRulesAcceptanceClient } from '../backend';
import { metricsEnabled } from '../GrowthMetricsPanel';
import { validListingId } from '../growthFeatures';
import { BananaButton as Button } from '../BananaButton';
import { t, useLanguage } from '../language';
/** @typedef {{listing_id:string,buyer_id:string,seller_id:string,stars:number,created_at:string}} Rating */
export default function RatingReview() {
  useLanguage();
  const session=useKnownSession();
  if (!metricsEnabled || !session) return <Text>{t('Moderator access required.')}</Text>;
  return <Queue key={session.user.id} token={session.access_token}/>;
}
/** @param {{token:string}} props */
function Queue({token}) {
  useLanguage();
  const [rows,setRows]=useState(/** @type {Rating[]} */([]));
  const [notice,setNotice]=useState('Loading moderation…');
  const [busy,setBusy]=useState(false);
  const [allowed,setAllowed]=useState(false);
  const generation=useRef(0), pending=useRef(false), active=useRef(false);
  const refresh=useCallback(async (/** @type {number} */ v)=>{
    const client=createRulesAcceptanceClient(token);
    const {data,error}=await client.rpc('banana_growth_metrics',{p_action:'moderate_queue'});
    if(v!==generation.current||!active.current)return;
    if(error||!Array.isArray(data))throw Error();
    const items=data.filter(x=>x&&validListingId(x.listing_id)&&validListingId(x.buyer_id)&&validListingId(x.seller_id)
      &&Number.isInteger(x.stars)&&x.stars>=1&&x.stars<=5&&typeof x.created_at==='string').slice(0,50);
    setRows(items);setAllowed(true);setNotice(items.length?'':'No items in this queue.');
  },[token]);
  const load=useCallback(()=>{
    const v=++generation.current;setRows([]);setAllowed(false);pending.current=true;setBusy(true);setNotice('Loading moderation…');
    void refresh(v).catch(()=>{if(v===generation.current)setNotice('Moderator access required.');})
      .finally(()=>{if(v===generation.current){pending.current=false;setBusy(false);}});
  },[refresh]);
  useFocusEffect(useCallback(()=>{
    const update=(/** @type {string|null} */ state)=>{
      active.current=state==='active';
      if(active.current)load();
      else{generation.current++;pending.current=false;setRows([]);setAllowed(false);setBusy(false);setNotice('Moderation hidden while the app is in the background.');}
    };
    update(AppState.currentState??null);const listener=AppState.addEventListener('change',update);
    return()=>{generation.current++;active.current=false;pending.current=false;listener.remove();setRows([]);setAllowed(false);setBusy(false);};
  },[load]));
  /** @param {Rating} row @param {boolean} approve */
  function decide(row,approve) {
    if(!allowed||pending.current||!active.current)return;
    const v=generation.current;
    Alert.alert(t('Confirm moderation action'),t(approve?'Approve this interaction rating?':'Reject this interaction rating?'),[
      {text:t('Cancel'),style:'cancel'},
      {text:t('Confirm'),onPress:()=>{void (async()=>{
        if(v!==generation.current||pending.current||!active.current)return;
        pending.current=true;setBusy(true);
        try{
          const c=createRulesAcceptanceClient(token);
          const {data,error}=await c.rpc('banana_growth_metrics',{p_action:'moderate_rating',p_listing:row.listing_id,p_buyer:row.buyer_id,p_approve:approve});
          if(error||data?.ok!==true)throw Error();
          if(v===generation.current&&active.current)await refresh(v);
        }catch{if(v===generation.current){setRows([]);setAllowed(false);setNotice('Could not save the action. Refresh before retrying.');}}
        finally{if(v===generation.current){pending.current=false;setBusy(false);}}
      })();}},
    ]);
  }
  return <ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.heading}>{t('Seller ratings moderation')}</Text>
    {notice?<Text accessibilityRole="alert">{t(notice)}</Text>:null}
    {allowed&&rows.map(row=><View style={styles.card} key={row.listing_id+':'+row.buyer_id}>
      <Text style={styles.heading}>{row.stars} / 5</Text>
      <Text>{t('Interaction rating (not a verified purchase)')}</Text>
      <Link href={{pathname:'/listings/[id]',params:{id:row.listing_id}}}>{t('Open listing')}</Link>
      <Button title={t('Approve rating')} disabled={busy} onPress={()=>decide(row,true)}/>
      <Button title={t('Reject rating')} disabled={busy} onPress={()=>decide(row,false)}/>
    </View>)}
    <Button title={t('Refresh')} disabled={busy} onPress={()=>{if(active.current)load();}}/>
  </ScrollView>;
}
const styles=StyleSheet.create({content:{padding:18,gap:14,flexGrow:1},heading:{fontWeight:'700',fontSize:20,color:'#173b2b'},card:{padding:12,gap:8,backgroundColor:'#fff',borderRadius:10,borderWidth:1,borderColor:'#dce3dd'}});
