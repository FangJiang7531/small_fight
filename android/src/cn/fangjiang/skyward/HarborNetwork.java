package cn.fangjiang.skyward;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;

/** 仅转发风铃港的固定接口，拒绝网页导航、重定向和非私网主机。 */
final class HarborNetwork {
    static final class Reply {
        final int status;
        final byte[] data;
        Reply(int status,byte[] data){this.status=status;this.data=data;}
    }
    static byte[] read(InputStream in,int max) throws IOException {
        if(in==null)throw new IOException();
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        byte[] buffer=new byte[8192];
        for(int n;(n=in.read(buffer))!=-1;){
            if(bytes.size()+n>max)throw new IOException();
            bytes.write(buffer,0,n);
        }
        return bytes.toByteArray();
    }
    static boolean allowed(String host){
        if(host==null||!host.matches("[0-9]{1,3}(?:[.][0-9]{1,3}){3}:[0-9]{1,5}"))return false;
        String[] parts=host.split("[.:]");
        int[] a=new int[5];
        for(int i=0;i<5;i++){
            a[i]=Integer.parseInt(parts[i]);
            if(!String.valueOf(a[i]).equals(parts[i])||a[i]>(i==4?65535:255))return false;
        }
        return a[4]>=1024&&(a[0]==10||a[0]==192&&a[1]==168||a[0]==172&&a[1]>=16&&a[1]<=31);
    }
    static Reply request(String host,String path,String auth,String body){
        HttpURLConnection http=null;
        try{
            if(!allowed(host)||path==null||!path.matches("/api/(state|session|action|health)"))throw new IOException();
            if(body==null||body.length()>16384||auth==null||!auth.isEmpty()&&!auth.matches("Bearer [A-Za-z0-9_-]{43}"))throw new IOException();
            boolean post=path.equals("/api/session")||path.equals("/api/action");
            http=(HttpURLConnection)new URL("http://"+host+path).openConnection();
            http.setInstanceFollowRedirects(false);
            http.setConnectTimeout(2800);http.setReadTimeout(4600);
            http.setUseCaches(false);
            http.setRequestProperty("Accept","application/json");
            http.setRequestProperty("Accept-Encoding","identity");
            if(!auth.isEmpty())http.setRequestProperty("Authorization",auth);
            if(post){
                byte[] json=body.getBytes(StandardCharsets.UTF_8);
                if(json.length>16384)throw new IOException();
                http.setRequestMethod("POST");http.setDoOutput(true);
                http.setRequestProperty("Content-Type","application/json");
                http.setFixedLengthStreamingMode(json.length);
                try(OutputStream out=http.getOutputStream()){out.write(json);}
            }
            int status=http.getResponseCode();
            if(status>=300&&status<400)throw new IOException();
            String type=http.getContentType();
            if(type==null||!type.startsWith("application/json"))return new Reply(404,new byte[0]);
            try(InputStream in=status>=400?http.getErrorStream():http.getInputStream()){
                return new Reply(status,read(in,1024*1024));
            }
        }catch(Exception e){
            return new Reply(0,new byte[0]);
        }finally{
            if(http!=null)http.disconnect();
        }
    }
}
