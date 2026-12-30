import { t, useLanguage } from '../language';
import { useCallback, useRef, useState } from 'react';
import { Alert, Image, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { BananaButton as Button } from '../BananaButton';
import { backend, createChatSafetyClient } from '../backend';
import { useSession } from '../useSession';
import { usePrivateView } from '../usePrivateView';
import { isPrivateViewCurrent } from '../privateViewGate';
import { profilePictureUri } from '../profilePicture';

export default function ProfilePictureReview() {
  useLanguage();
  const userId=useSession()?.user.id;
  return userId ? <Review key={userId} userId={userId}/> : <Text>Sign in to access moderation.</Text>;
}
/** @typedef {{user_id:string,jpeg:string,revision:string,name:string}} Row */
/** @param {{userId:string}} props */
function Review({userId}) {
  useLanguage();
  const [approved,setApproved]=useState(false);
  const [rows,setRows]=useState(/** @type {Row[]} */ ([]));
  const [after,setAfter]=useState(/** @type {string|null} */ (null));
  const [request,setRequest]=useState(0);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [allowed,setAllowed]=useState(false);
  const pending=useRef(false);
  const version=useRef(0);
  const hide=useCallback(()=>{version.current++;setRows([]);setAllowed(false);setBusy(false);pending.current=false;},[]);
  const resume=useCallback(()=>setRequest(v=>v+1),[]);
  const gate=usePrivateView(hide,resume);
  useFocusEffect(useCallback(()=>{
    if(!backend||!gate.current.active)return;
    const epoch=gate.current.version;
    const gen=++version.current;
    setBusy(true);setRows([]);setAllowed(false);setNotice('');
    void backend.rpc('banana_moderator_profile_pictures',{p_approved:approved,p_after:after}).then(({data,error})=>{
      if(gen!==version.current||!isPrivateViewCurrent(gate.current,epoch))return;
      setBusy(false);
      if(error){setNotice('Could not verify moderator access or load pictures. Refresh to retry.');return;}
      setAllowed(true);setRows(Array.isArray(data)?data:[]);
    },()=>{if(gen===version.current){setBusy(false);setNotice('Could not load pictures. Refresh to retry.');}});
    return ()=>{version.current++;};
  },[approved,after,request,gate]));
  /** @param {Row} row @param {boolean} approve @param {()=>boolean} imageReady */
  function confirm(row,approve,imageReady){
    Alert.alert('Confirm moderation action',approve?'Approve this profile picture?':'Remove this profile picture?',[
      {text:'Cancel',style:'cancel'},
      {text:'Confirm',style:approve?'default':'destructive',onPress:()=>void decide(row,approve,imageReady)}
    ]);
  }
  /** @param {Row} row @param {boolean} approve @param {()=>boolean} imageReady */
  async function decide(row,approve,imageReady){
    if(!backend||pending.current||!allowed||!gate.current.active||(approve&&!imageReady()))return;
    pending.current=true;setBusy(true);
    const gen=version.current; const epoch=gate.current.version;
    try{
      const {data:{session}}=await backend.auth.getSession();
      if(session?.user.id!==userId||gen!==version.current||!isPrivateViewCurrent(gate.current,epoch)||(approve&&!imageReady()))return;
      const {data,error}=await createChatSafetyClient(session.access_token).rpc('banana_review_profile_picture',{
        p_user_id:row.user_id,p_revision:row.revision,p_approve:approve
      });
      if(error||data!==true)throw new Error('Review not confirmed');
      if(gen===version.current&&isPrivateViewCurrent(gate.current,epoch)){setAfter(null);setRequest(v=>v+1);}
    }catch{if(gen===version.current){setRows([]);setAllowed(false);setNotice('Could not save the action. Refresh before retrying.');}}
    finally{if(gen===version.current){pending.current=false;setBusy(false);}}
  }
  return <ScrollView contentContainerStyle={{padding:16,gap:12}}>
    <Text style={{fontSize:22,fontWeight:'700',color:'#184b35'}}>{t("Profile picture review")}</Text>
    <Button title={t("Pending pictures")} selected={!approved} disabled={busy} onPress={()=>{setAfter(null);setApproved(false);}}/>
    <Button title={t("Approved pictures")} selected={approved} disabled={busy} onPress={()=>{setAfter(null);setApproved(true);}}/>
    <Button title={t("Refresh")} disabled={busy} onPress={()=>{setAfter(null);setRequest(v=>v+1);}}/>
    {notice?<Text accessibilityRole="alert">{t(notice)}</Text>:null}
    {busy?<Text>{t("Loading…")}</Text>:null}
    {allowed&&rows.length===0?<Text>No pictures in this queue.</Text>:null}
    {allowed&&rows.map(row=><ReviewCard key={row.revision} row={row} approved={approved} busy={busy} onReview={confirm}/>)}
    {allowed&&rows.length===20&&<Button title={t("Next page")} disabled={busy} onPress={()=>setAfter(rows[rows.length-1].user_id)}/>}
  </ScrollView>;
}
/** @param {{row:Row,approved:boolean,busy:boolean,onReview:(row:Row,approve:boolean,imageReady:()=>boolean)=>void}} props */
function ReviewCard({row,approved,busy,onReview}){
  const loaded=useRef(false);
  const [ready,setReady]=useState(false);
  const uri=profilePictureUri(row.jpeg);
  return <View style={{backgroundColor:'white',padding:12,gap:10,borderRadius:12}}>
    <Text style={{fontWeight:'700'}}>{row.name}</Text>
    {uri?<Image source={{uri}} style={{height:180,width:'100%',resizeMode:'contain'}} accessibilityLabel="Picture awaiting moderation"
      onLoad={()=>{loaded.current=true;setReady(true);}} onError={()=>{loaded.current=false;setReady(false);}}/>:<Text>Invalid picture.</Text>}
    {!approved&&<Button title={t("Approve picture")} disabled={busy||!ready} onPress={()=>onReview(row,true,()=>loaded.current)}/>}
    <Button title={t("Remove picture")} variant="danger" disabled={busy} onPress={()=>onReview(row,false,()=>true)}/>
  </View>;
}
