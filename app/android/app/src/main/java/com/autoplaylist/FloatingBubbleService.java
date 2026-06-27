package com.autoplaylist;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.IBinder;
import android.provider.Settings;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.ImageView;
import android.widget.TextView;
import android.widget.LinearLayout;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

import com.facebook.react.bridge.ReactApplicationContext;

/**
 * Foreground service that shows a floating bubble overlay on top of other apps.
 * The bubble uses TYPE_APPLICATION_OVERLAY (Android 8+) with SYSTEM_ALERT_WINDOW permission.
 * Tapping the bubble broadcasts an event caught by FloatingBubbleModule.
 */
public class FloatingBubbleService extends Service {

    public static final String ACTION_STOP = "com.autoplaylist.STOP_BUBBLE";
    public static final String ACTION_TAP = "com.autoplaylist.BUBBLE_TAP";
    static final String CHANNEL_ID = "autoplaylist_bubble_channel";
    static final int NOTIFICATION_ID = 1001;

    private WindowManager windowManager;
    private View bubbleView;
    private WindowManager.LayoutParams bubbleParams;

    // Track touch position for drag vs tap detection
    private float initialTouchX;
    private float initialTouchY;
    private int initialX;
    private int initialY;
    private long touchDownTime;
    private static final long TAP_THRESHOLD_MS = 200;
    private static final float TAP_THRESHOLD_PX = 10;

    @Override
    public void onCreate() {
        super.onCreate();
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        createNotificationChannel();
        startForeground(NOTIFICATION_ID, buildNotification());
        showBubble();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopSelf();
        }
        return START_STICKY;
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        if (bubbleView != null && windowManager != null) {
            windowManager.removeView(bubbleView);
            bubbleView = null;
        }
        super.onDestroy();
    }

    private void showBubble() {
        if (!Settings.canDrawOverlays(this)) return;

        int layoutType = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY;

        bubbleParams = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            layoutType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        );
        bubbleParams.gravity = Gravity.TOP | Gravity.LEFT;
        bubbleParams.x = 0;
        bubbleParams.y = 300;

        bubbleView = createBubbleView();
        bubbleView.setOnTouchListener(buildDragTouchListener());

        windowManager.addView(bubbleView, bubbleParams);
    }

    private View createBubbleView() {
        // Build a circular button: colored circle with a music note
        LinearLayout container = new LinearLayout(this);
        container.setOrientation(LinearLayout.VERTICAL);
        container.setGravity(Gravity.CENTER);

        // Outer circle
        LinearLayout circle = new LinearLayout(this);
        circle.setOrientation(LinearLayout.VERTICAL);
        circle.setGravity(Gravity.CENTER);

        int sizePx = dpToPx(56);
        LinearLayout.LayoutParams circleParams = new LinearLayout.LayoutParams(sizePx, sizePx);
        circle.setLayoutParams(circleParams);

        // Background drawable: red circle
        android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable();
        bg.setShape(android.graphics.drawable.GradientDrawable.OVAL);
        bg.setColor(Color.parseColor("#FF0000"));
        bg.setStroke(2, Color.parseColor("#CC0000"));
        circle.setBackground(bg);

        // Music note icon (text emoji as placeholder)
        TextView icon = new TextView(this);
        icon.setText("♫");
        icon.setTextSize(24);
        icon.setTextColor(Color.WHITE);
        icon.setGravity(Gravity.CENTER);
        circle.addView(icon);

        container.addView(circle);
        return container;
    }

    private View.OnTouchListener buildDragTouchListener() {
        return (view, event) -> {
            switch (event.getAction()) {
                case MotionEvent.ACTION_DOWN:
                    initialX = bubbleParams.x;
                    initialY = bubbleParams.y;
                    initialTouchX = event.getRawX();
                    initialTouchY = event.getRawY();
                    touchDownTime = System.currentTimeMillis();
                    return true;

                case MotionEvent.ACTION_MOVE:
                    bubbleParams.x = initialX + (int) (event.getRawX() - initialTouchX);
                    bubbleParams.y = initialY + (int) (event.getRawY() - initialTouchY);
                    windowManager.updateViewLayout(bubbleView, bubbleParams);
                    return true;

                case MotionEvent.ACTION_UP:
                    float dx = Math.abs(event.getRawX() - initialTouchX);
                    float dy = Math.abs(event.getRawY() - initialTouchY);
                    long elapsed = System.currentTimeMillis() - touchDownTime;

                    // Distinguish tap from drag
                    if (dx < TAP_THRESHOLD_PX && dy < TAP_THRESHOLD_PX && elapsed < TAP_THRESHOLD_MS) {
                        onBubbleTapped();
                    }
                    return true;
            }
            return false;
        };
    }

    private void onBubbleTapped() {
        // Send broadcast caught by FloatingBubbleModule to emit to React Native JS
        Intent intent = new Intent(ACTION_TAP);
        sendBroadcast(intent);
        animateTap();
    }

    private void animateTap() {
        if (bubbleView == null) return;
        bubbleView.animate()
            .scaleX(0.85f)
            .scaleY(0.85f)
            .setDuration(80)
            .withEndAction(() ->
                bubbleView.animate()
                    .scaleX(1f)
                    .scaleY(1f)
                    .setDuration(80)
                    .start()
            )
            .start();
    }

    private Notification buildNotification() {
        Intent stopIntent = new Intent(this, FloatingBubbleService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPendingIntent = PendingIntent.getService(
            this, 0, stopIntent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );

        Intent openAppIntent = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent openAppPendingIntent = PendingIntent.getActivity(
            this, 0, openAppIntent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("AutoPlaylist Active")
            .setContentText("Floating bubble is visible — tap it to identify songs")
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentIntent(openAppPendingIntent)
            .addAction(android.R.drawable.ic_delete, "Stop", stopPendingIntent)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "AutoPlaylist Bubble",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Notification for AutoPlaylist floating bubble service");
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(channel);
        }
    }

    private int dpToPx(int dp) {
        float density = getResources().getDisplayMetrics().density;
        return Math.round(dp * density);
    }
}
