package cn.fangjiang.skyward;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** 只执行随 APK 安装的游戏内容。服务器只提供 JSON，不加载远端网页。 */
public final class HarborActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private static final int READ=17, WRITE=18;
    private final ExecutorService files=Executors.newSingleThreadExecutor();
    private final ExecutorService requests=Executors.newFixedThreadPool(2);
    private WebView web;
    private byte[] pendingSave;
    private boolean selecting;
    private AlertDialog exit;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout stage=new FrameLayout(this);
        stage.setBackgroundColor(Color.rgb(16,62,70));
        web=new WebView(this);
        stage.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(stage);
        if(Build.VERSION.SDK_INT>=28){
            stage.setOnApplyWindowInsetsListener((v,insets)->{
                DisplayCutout cut=insets.getDisplayCutout();
                int left=0,top=0,right=0,bottom=0;
                if(cut!=null){
                    left=cut.getSafeInsetLeft();top=cut.getSafeInsetTop();
                    right=cut.getSafeInsetRight();bottom=cut.getSafeInsetBottom();
                }
                if(Build.VERSION.SDK_INT>=30){
                    android.graphics.Insets nav=insets.getInsets(WindowInsets.Type.mandatorySystemGestures());
                    bottom=Math.max(bottom,nav.bottom);
                }
                v.setPadding(left,top,right,bottom);
                return insets;
            });
        }
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::stepBack);
        immerse();
        web.setBackgroundColor(Color.rgb(16,62,70));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings prefs=web.getSettings();
        prefs.setJavaScriptEnabled(true);
        prefs.setDomStorageEnabled(true);
        prefs.setAllowFileAccess(false);
        prefs.setAllowContentAccess(false);
        prefs.setSupportMultipleWindows(false);
        prefs.setJavaScriptCanOpenWindowsAutomatically(false);
        prefs.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        prefs.setMediaPlaybackRequiresUserGesture(false);
        prefs.setTextZoom(100);
        prefs.setSupportZoom(false);
        web.setWebViewClient(new LocalClient());
        web.addJavascriptInterface(new Port(),"WindHarbor");
        web.loadUrl(ORIGIN+"/index.html");
    }
    private void immerse(){
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController controller=getWindow().getInsetsController();
            if(controller!=null){
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
            }
        }else{
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN|
                    View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }
    @Override public void onWindowFocusChanged(boolean on){
        super.onWindowFocusChanged(on);
        if(on)immerse();
    }
    @Override protected void onResume(){
        super.onResume();
        if(web!=null){web.onResume();web.resumeTimers();immerse();}
    }
    @Override protected void onPause(){
        if(web!=null){
            web.evaluateJavascript("window.portSleep?.()",null);
            web.onPause();web.pauseTimers();
        }
        super.onPause();
    }
    @Override protected void onDestroy(){
        if(exit!=null)exit.dismiss();
        if(web!=null){
            web.removeJavascriptInterface("WindHarbor");
            web.destroy();web=null;
        }
        requests.shutdownNow();files.shutdownNow();
        super.onDestroy();
    }
    @Override public void onBackPressed(){stepBack();}
    private void stepBack(){
        if(web==null||isFinishing()||exit!=null&&exit.isShowing())return;
        web.evaluateJavascript("typeof window.portBack==='function' && window.portBack()",result->{
            if(!"true".equals(result)&&!isFinishing()&&!isDestroyed()){
                exit=new AlertDialog.Builder(this).setTitle("离开风铃港？")
                    .setMessage("游戏会保留本机进度。卸载或清理数据前，请先导出存档。")
                    .setNegativeButton("继续游玩",null)
                    .setPositiveButton("退出游戏",(d,n)->finish()).show();
            }
        });
    }
    private class LocalClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
            return !(ORIGIN+"/index.html").equals(req.getUrl().toString());
        }
        private WebResourceResponse miss(){
            return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
            Uri url=request.getUrl();
            String path=url.getPath();
            if(!url.toString().startsWith(ORIGIN+"/")||!"GET".equals(request.getMethod())||path==null||
                    !path.matches("/(?:index[.]html|[a-z0-9_-]+[.](?:js|css)|assets/(?:art|fonts|music)/[A-Za-z0-9_-]+[.](?:webp|woff2|mp3))"))return miss();
            String ext=path.substring(path.lastIndexOf('.')+1);
            String mime;
            switch(ext){
                case "html":mime="text/html";break;
                case "js":mime="application/javascript";break;
                case "css":mime="text/css";break;
                case "mp3":mime="audio/mpeg";break;
                case "woff2":mime="font/woff2";break;
                default:mime="image/webp";
            }
            try{
                InputStream stream=getAssets().open("www"+path);
                HashMap<String,String> headers=new HashMap<>();
                headers.put("Cache-Control","no-store");
                headers.put("X-Content-Type-Options","nosniff");
                headers.put("Content-Security-Policy","default-src 'self'; base-uri 'none'; object-src 'none'; frame-src 'none'; connect-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:");
                return new WebResourceResponse(mime,ext.equals("html")||ext.equals("css")||ext.equals("js")?"UTF-8":null,200,"OK",headers,stream);
            }catch(IOException e){return miss();}
        }
    }
    private void message(String text){
        runOnUiThread(()->{if(!isDestroyed())Toast.makeText(this,text,Toast.LENGTH_SHORT).show();});
    }
    private void deliver(String fn,byte[] data){
        String encoded=Base64.encodeToString(data,Base64.NO_WRAP);
        runOnUiThread(()->{if(web!=null&&!isFinishing())web.evaluateJavascript(fn+"('"+encoded+"')",null);});
    }
    private void sendSave(InputStream in)throws IOException{
        byte[] bytes=HarborNetwork.read(in,1000000);
        deliver("window.portRead",bytes);
    }
    private void choose(int kind,byte[] data,int stage){
        if(selecting||isFinishing())return;
        Intent pick=new Intent(kind==READ?Intent.ACTION_OPEN_DOCUMENT:Intent.ACTION_CREATE_DOCUMENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        pick.setType(kind==READ?"*/*":"application/json");
        if(kind==WRITE)pick.putExtra(Intent.EXTRA_TITLE,"小小战争-"+stage+"关-"+System.currentTimeMillis()+".json");
        pendingSave=data;
        selecting=true;
        try{startActivityForResult(pick,kind);}
        catch(RuntimeException ex){pendingSave=null;selecting=false;message("手机未提供文件选择器");}
    }
    @Override protected void onActivityResult(int kind,int result,Intent data){
        super.onActivityResult(kind,result,data);
        if(kind!=READ&&kind!=WRITE)return;
        selecting=false;
        byte[] pending=pendingSave;pendingSave=null;
        if(result!=RESULT_OK||data==null||data.getData()==null)return;
        Uri uri=data.getData();
        if(!"content".equals(uri.getScheme())){message("请选择系统文件中的存档");return;}
        files.execute(()->{
            try{
                if(kind==READ){
                    try(InputStream input=getContentResolver().openInputStream(uri)){sendSave(input);}
                }else if(pending!=null){
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                        if(out==null)throw new IOException();
                        out.write(pending);
                    }
                    message("已导出本机进度，不含联机身份");
                }else message("请重新导出进度");
            }catch(Exception ex){message("无法读写此文件，当前进度已保留");}
        });
    }
    private final class Port {
        @JavascriptInterface public String serverOrigin(){return HarborConfig.ORIGIN;}
        @JavascriptInterface public void save(String value,int stage){
            if(value==null||value.length()>1000000||stage<0||stage>100000)return;
            byte[] data=value.getBytes(StandardCharsets.UTF_8);
            if(data.length>1000000){message("存档过大");return;}
            runOnUiThread(()->choose(WRITE,data,stage));
        }
        @JavascriptInterface public void load(){runOnUiThread(()->choose(READ,null,0));}
        @JavascriptInterface public void preview(int stage){
            if(stage!=42&&stage!=180)return;
            files.execute(()->{
                try(InputStream input=getAssets().open("trials/"+stage+".json")){sendSave(input);}
                catch(IOException e){message("体验档暂时不可用");}
            });
        }
        @JavascriptInterface public void query(int id,String host,String route,String auth,String body){
            if(id<=0)return;
            requests.execute(()->{
                HarborNetwork.Reply r=HarborNetwork.request(host,route,auth,body);
                deliver("window.portReply.bind(null,"+id+","+r.status+")",r.data);
            });
        }
    }
}
