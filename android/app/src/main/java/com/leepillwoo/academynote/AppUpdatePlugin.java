package com.leepillwoo.academynote;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * 앱 업데이트 플러그인. GitHub 릴리스의 새 APK를 내려받고 안드로이드 설치 화면을 엽니다. 웹 쪽: src/native/update.ts
 * 안드로이드는 앱이 몰래 설치할 수 없어서, 마지막 "설치"는 사용자가 누릅니다.
 * 같은 서명 키로 만든 APK라 기록은 그대로 남습니다.
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {

    /** 이 저장소의 릴리스만 받습니다. (src/native/update.ts의 RELEASE_DOWNLOAD_PREFIX와 같음) */
    private static final String ALLOWED_PREFIX = "https://github.com/LeePillWoo/academy-note/releases/download/";

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || !url.startsWith(ALLOWED_PREFIX) || !url.endsWith(".apk")) {
            call.reject("업데이트 주소가 올바르지 않습니다.");
            return;
        }
        Context context = getContext();
        // 안드로이드 8부터는 "출처를 알 수 없는 앱 설치"를 앱마다 허용해야 합니다. 없으면 설정 화면을 엽니다.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.getPackageManager().canRequestPackageInstalls()) {
            Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + context.getPackageName()));
            settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(settings);
            call.reject("설치 권한을 허용한 뒤 업데이트를 다시 눌러 주세요.", "NEED_PERMISSION");
            return;
        }

        new Thread(() -> {
            HttpURLConnection connection = null;
            try {
                File dir = new File(context.getCacheDir(), "updates");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("저장 폴더를 만들지 못했습니다.");
                File file = new File(dir, "academy-note.apk");

                // GitHub는 다른 주소(https)로 넘겨주므로 따라갑니다.
                connection = (HttpURLConnection) new URL(url).openConnection();
                connection.setInstanceFollowRedirects(true);
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(30000);
                int code = connection.getResponseCode();
                if (code != HttpURLConnection.HTTP_OK) throw new Exception("HTTP " + code);
                long total = connection.getContentLengthLong();
                try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(file)) {
                    byte[] buffer = new byte[64 * 1024];
                    long done = 0;
                    int lastPercent = -1;
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        done += read;
                        if (total > 0) {
                            int percent = (int) (done * 100 / total);
                            if (percent != lastPercent) {
                                lastPercent = percent;
                                JSObject progress = new JSObject();
                                progress.put("percent", percent);
                                notifyListeners("progress", progress);
                            }
                        }
                    }
                }

                Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
                Intent install = new Intent(Intent.ACTION_VIEW);
                install.setDataAndType(uri, "application/vnd.android.package-archive");
                install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(install);
                call.resolve();
            } catch (Exception e) {
                call.reject("업데이트를 내려받지 못했습니다: " + e.getMessage());
            } finally {
                if (connection != null) connection.disconnect();
            }
        }).start();
    }
}
