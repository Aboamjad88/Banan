import { useState } from 'react';
import { Image, Text, View } from 'react-native';

/** @param {{uri?: string, name?: string, size?: number}} props */
export function ProfileAvatar({uri, name='', size=52}) {
  const [failed, setFailed] = useState('');
  return <View style={{width:size,height:size,borderRadius:size/2,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:'#fff2ae'}}>
    {uri && failed !== uri ? <Image source={{uri}} style={{width:size,height:size}} accessible={false} onError={()=>setFailed(uri)} /> :
      <Text style={{color:'#184b35',fontWeight:'700',fontSize:size*0.42}}>{name.trim().slice(0,1).toUpperCase() || '?'}</Text>}
  </View>;
}
