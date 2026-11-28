package com.hrdrive.app;
import android.content.*;import android.util.Base64;import android.security.keystore.*;import java.security.KeyStore;import javax.crypto.*;import javax.crypto.spec.GCMParameterSpec;import java.nio.charset.StandardCharsets;import java.util.*;
final class Settings {
 static final String ALIAS="hr-drive-access-v1"; static android.content.SharedPreferences prefs(Context c){return c.getSharedPreferences("drive",Context.MODE_PRIVATE);}
 static javax.crypto.SecretKey key() throws Exception {KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);if(!ks.containsAlias(ALIAS)){KeyGenerator gen=KeyGenerator.getInstance("AES","AndroidKeyStore");gen.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());gen.generateKey();}return (javax.crypto.SecretKey)ks.getKey(ALIAS,null);}
 static void save(Context c,String url,String token)throws Exception {Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key());String v=Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(cipher.doFinal(token.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);prefs(c).edit().putString("url",url).putString("token",v).apply();}
 static String token(Context c)throws Exception{String v=prefs(c).getString("token","");if(v.isEmpty())return "";String[] p=v.split(":");Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(p[0],Base64.NO_WRAP)));return new String(cipher.doFinal(Base64.decode(p[1],Base64.NO_WRAP)),StandardCharsets.UTF_8);}
 static Set<String> getSet(Context c,String name){return new HashSet<>(prefs(c).getStringSet(name,Collections.emptySet()));}
 static synchronized void add(Context c,String name,String value){Set<String>s=getSet(c,name);s.add(value);prefs(c).edit().putStringSet(name,s).apply();}
 static synchronized void remove(Context c,String name,String value){Set<String>s=getSet(c,name);s.remove(value);prefs(c).edit().putStringSet(name,s).apply();}
}
