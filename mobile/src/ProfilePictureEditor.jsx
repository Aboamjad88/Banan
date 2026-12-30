import { t, useLanguage } from './language';
import { useCallback, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { BananaButton as Button } from './BananaButton';
import { backend, createChatSafetyClient } from './backend';
import { ProfileAvatar } from './ProfileAvatar';
import { profilePictures, profilePictureUri } from './profilePicture';

/** @param {{userId:string,name:string}} props */
export function ProfilePictureEditor({userId,name}) {
  useLanguage();
  const [photo,setPhoto] = useState(/** @type {{uri:string,approved:boolean}|undefined} */ (undefined));
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const generation = useRef(0);
  const pending = useRef(false);
  useFocusEffect(useCallback(()=>{
    const version=++generation.current;
    setPhoto(undefined);
    if (backend) void profilePictures(backend,[userId]).then(rows=>{
      if(version===generation.current)setPhoto(rows.get(userId));
    }).catch(()=>{});
    return ()=>{generation.current++;};
  },[userId]));
  /** @param {boolean} remove */
  async function change(remove) {
    if (!backend || pending.current) return;
    pending.current=true; setBusy(true); setNotice('');
    const version=generation.current;
    try {
      const {data:{session}}=await backend.auth.getSession();
      if(session?.user.id!==userId) throw new Error('Session changed');
      const client=createChatSafetyClient(session.access_token);
      let jpeg=null;
      if(!remove){
        const picked=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:true,aspect:[1,1],quality:1});
        if(picked.canceled)return;
        const asset=picked.assets[0];
        if(!asset?.uri)throw new Error('No image');
        const context=ImageManipulator.manipulate(asset.uri);
        context.resize({width:192,height:192});
        const image=await context.renderAsync();
        const result=await image.saveAsync({compress:0.65,format:SaveFormat.JPEG,base64:true});
        jpeg=result.base64;
        if(!profilePictureUri(jpeg))throw new Error('Picture too large or invalid');
      }
      if(version!==generation.current)return;
      const {data,error}=await client.rpc('banana_set_profile_picture',{p_jpeg:jpeg});
      if(error || data!==true)throw new Error('Photo save not confirmed');
      if(version===generation.current){
        const uri=profilePictureUri(jpeg);
        setPhoto(uri?{uri,approved:false}:undefined);
        setNotice(remove?'Profile picture removed.':'Picture submitted for moderator review.');
      }
    }catch{
      if(version===generation.current)setNotice('Could not save the profile picture. Try again.');
    }finally{pending.current=false;setBusy(false);}
  }
  return <View style={{gap:8,alignItems:'center'}}>
    <ProfileAvatar uri={photo?.uri} name={name} size={76}/>
    <Text>{photo ? photo.approved?'Profile picture approved':'Picture waiting for review':'Optional profile picture'}</Text>
    <Text style={{color:'#5b665d',textAlign:'center'}}>Approved pictures can be seen by signed-in buyers and conversation partners. This is not identity verification.</Text>
    <Button title={photo?'Change profile picture':'Choose profile picture'} disabled={busy} onPress={()=>void change(false)}/>
    {photo&&<Button title="Remove profile picture" disabled={busy} onPress={()=>Alert.alert('Remove profile picture?','Your picture will no longer be shown in Banana.',[{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>void change(true)}])}/>}
    {notice?<Text accessibilityRole="alert">{t(notice)}</Text>:null}
  </View>;
}
