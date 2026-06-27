package com.autoplaylist;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.provider.Settings;

import androidx.annotation.NonNull;

import com.facebook.react.bridge.LifecycleEventListener;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.modules.core.DeviceEventManagerModule;

/**
 * React Native native module bridging FloatingBubbleService to JavaScript.
 * Exposes startBubble() and stopBubble() methods, and emits "onBubbleTap" events.
 */
public class FloatingBubbleModule extends ReactContextBaseJavaModule implements LifecycleEventListener {

    private static final String MODULE_NAME = "FloatingBubbleModule";
    private static final String EVENT_BUBBLE_TAP = "onBubbleTap";

    private final ReactApplicationContext reactContext;
    private BroadcastReceiver tapReceiver;
    private boolean isReceiverRegistered = false;

    public FloatingBubbleModule(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;
        reactContext.addLifecycleEventListener(this);
    }

    @NonNull
    @Override
    public String getName() {
        return MODULE_NAME;
    }

    @ReactMethod
    public void startBubble(Promise promise) {
        try {
            if (!Settings.canDrawOverlays(reactContext)) {
                promise.reject("PERMISSION_DENIED", "SYSTEM_ALERT_WINDOW permission not granted");
                return;
            }

            Intent intent = new Intent(reactContext, FloatingBubbleService.class);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                reactContext.startForegroundService(intent);
            } else {
                reactContext.startService(intent);
            }

            registerTapReceiver();
            promise.resolve(null);
        } catch (Exception e) {
            promise.reject("START_FAILED", e.getMessage());
        }
    }

    @ReactMethod
    public void stopBubble(Promise promise) {
        try {
            Intent intent = new Intent(reactContext, FloatingBubbleService.class);
            intent.setAction(FloatingBubbleService.ACTION_STOP);
            reactContext.startService(intent);

            unregisterTapReceiver();
            if (promise != null) promise.resolve(null);
        } catch (Exception e) {
            if (promise != null) promise.reject("STOP_FAILED", e.getMessage());
        }
    }

    @ReactMethod
    public void checkOverlayPermission(Promise promise) {
        boolean canDraw = Settings.canDrawOverlays(reactContext);
        promise.resolve(canDraw);
    }

    private void registerTapReceiver() {
        if (isReceiverRegistered) return;

        tapReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (FloatingBubbleService.ACTION_TAP.equals(intent.getAction())) {
                    sendEventToJS(EVENT_BUBBLE_TAP);
                }
            }
        };

        IntentFilter filter = new IntentFilter(FloatingBubbleService.ACTION_TAP);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            reactContext.registerReceiver(tapReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            reactContext.registerReceiver(tapReceiver, filter);
        }
        isReceiverRegistered = true;
    }

    private void unregisterTapReceiver() {
        if (!isReceiverRegistered || tapReceiver == null) return;
        try {
            reactContext.unregisterReceiver(tapReceiver);
        } catch (Exception ignored) {}
        isReceiverRegistered = false;
    }

    private void sendEventToJS(String eventName) {
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
            .emit(eventName, null);
    }

    @ReactMethod
    public void addListener(String eventName) {
        // Required for RN built-in event listener (no-op)
    }

    @ReactMethod
    public void removeListeners(Integer count) {
        // Required for RN built-in event listener (no-op)
    }

    @Override
    public void onHostResume() {}

    @Override
    public void onHostPause() {}

    @Override
    public void onHostDestroy() {
        unregisterTapReceiver();
    }
}
