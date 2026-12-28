package com.touchline.game;

import android.app.Activity;
import android.content.Context;
import android.hardware.input.InputManager;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Log;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import java.io.IOException;
import java.util.Locale;

/** Shows the game, and gives it what a web page cannot have: controllers, vibration, and hosting on the Wi-Fi. */
public class MainActivity extends Activity implements InputManager.InputDeviceListener {
  private WebView web; private Vibrator vibrator; private InputManager inputs; private Nearby nearby; private LanHost host;
  private volatile int pad = -1, buttons; private volatile boolean sony; private volatile float ax, ay, rx, ry; private int hat; private boolean lt, rt;

  private final class Bridge {
    /** The controller right now: "x,y,rx,ry,buttons,sony", or "" when none is connected. */
    @JavascriptInterface public String pad() { return pad < 0 ? "" : String.format(Locale.ROOT, "%.3f,%.3f,%.3f,%.3f,%d,%d", ax, ay, rx, ry, buttons, sony ? 1 : 0); }
    @JavascriptInterface public boolean padBuzz(int ms, int amp) { InputDevice d = pad < 0 ? null : InputDevice.getDevice(pad); if (d == null) return false; Vibrator v = padVibrator(d); return v != null && v.hasVibrator() && shake(v, ms, amp); }
    @JavascriptInterface public boolean buzz(int ms, int amp) { return vibrator != null && vibrator.hasVibrator() && shake(vibrator, ms, amp); }
    @JavascriptInterface public void still() { if (vibrator != null) vibrator.cancel(); }
    @JavascriptInterface public String lanHost(String name, int port) { synchronized (MainActivity.this) { stopHost(); String ip = Nearby.address(); if (ip.isEmpty()) return ""; try { host = new LanHost(port); } catch (IOException e) { Log.w("Touchline", "cannot host", e); return ""; } nearby.announce(name, port); return ip; } }
    @JavascriptInterface public String lanPoll() { LanHost h = host; return h == null ? "[]" : h.poll(); }
    @JavascriptInterface public void lanSend(int id, String s) { LanHost h = host; if (h != null) h.send(id, s); }
    @JavascriptInterface public void lanBin(int id, String s) { LanHost h = host; if (h != null) h.bin(id, s); }
    @JavascriptInterface public void lanDrop(int id) { LanHost h = host; if (h != null) h.drop(id); }
    @JavascriptInterface public void lanStop() { synchronized (MainActivity.this) { stopHost(); } }
    @JavascriptInterface public void lanFind(boolean on) { nearby.look(on); }
    @JavascriptInterface public String lanFound() { return nearby.list(); }
  }
  private void stopHost() { if (host != null) host.stop(); host = null; nearby.hush(); }

  @SuppressWarnings("deprecation") private static Vibrator padVibrator(InputDevice d) { return Build.VERSION.SDK_INT >= 31 ? d.getVibratorManager().getDefaultVibrator() : d.getVibrator(); }
  private static boolean shake(Vibrator v, int ms, int amp) {
    int a = Math.max(1, Math.min(255, amp)), t = Math.max(10, Math.min(600, ms));
    // Phones that cannot vary strength get shorter pulses for lighter effects instead.
    VibrationEffect e = v.hasAmplitudeControl() ? VibrationEffect.createOneShot(t, a) : VibrationEffect.createOneShot(Math.max(12, t * a / 255), VibrationEffect.DEFAULT_AMPLITUDE);
    try { if (Build.VERSION.SDK_INT >= 33) v.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA)); else v.vibrate(e, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).build()); return true; } catch (RuntimeException x) { return false; }
  }

  // ---- controllers
  private static boolean isPad(InputDevice d) { return d != null && !d.isVirtual() && ((d.getSources() & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD || (d.getSources() & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK) && d.getMotionRange(MotionEvent.AXIS_X) != null; }
  private void use(int id) { if (pad == id) return; InputDevice d = InputDevice.getDevice(id); if (!isPad(d)) return; clear(); pad = id; sony = d.getVendorId() == 0x054c || d.getName().toLowerCase(Locale.ROOT).matches(".*(sony|dualshock|dualsense|playstation|ps[345]).*"); }
  private void clear() { buttons = 0; hat = 0; lt = rt = false; ax = ay = rx = ry = 0; }
  private void findPad() { for (int id : InputDevice.getDeviceIds()) if (isPad(InputDevice.getDevice(id))) { use(id); return; } }
  @Override public void onInputDeviceAdded(int id) { if (pad < 0) use(id); }
  @Override public void onInputDeviceRemoved(int id) { if (id == pad) { pad = -1; clear(); findPad(); } }
  @Override public void onInputDeviceChanged(int id) { }
  private static int bit(int key) {
    switch (key) {
      case KeyEvent.KEYCODE_BUTTON_A: return 0; case KeyEvent.KEYCODE_BUTTON_B: return 1; case KeyEvent.KEYCODE_BUTTON_X: return 2; case KeyEvent.KEYCODE_BUTTON_Y: return 3; case KeyEvent.KEYCODE_BUTTON_L1: return 4; case KeyEvent.KEYCODE_BUTTON_R1: return 5; case KeyEvent.KEYCODE_BUTTON_L2: return 6; case KeyEvent.KEYCODE_BUTTON_R2: return 7;
      case KeyEvent.KEYCODE_BUTTON_SELECT: return 8; case KeyEvent.KEYCODE_BUTTON_START: return 9; case KeyEvent.KEYCODE_BUTTON_THUMBL: return 10; case KeyEvent.KEYCODE_BUTTON_THUMBR: return 11; case KeyEvent.KEYCODE_DPAD_UP: return 12; case KeyEvent.KEYCODE_DPAD_DOWN: return 13; case KeyEvent.KEYCODE_DPAD_LEFT: return 14; case KeyEvent.KEYCODE_DPAD_RIGHT: return 15; default: return -1;
    }
  }
  @Override public boolean dispatchKeyEvent(KeyEvent e) {
    InputDevice d = e.getDevice(); int b = bit(e.getKeyCode());
    if (isPad(d)) { if (b >= 0) { use(d.getId()); if (e.getAction() == KeyEvent.ACTION_DOWN) buttons |= 1 << b; else if (e.getAction() == KeyEvent.ACTION_UP) buttons &= ~(1 << b); return true; } if (e.getKeyCode() == KeyEvent.KEYCODE_BACK || e.getKeyCode() == KeyEvent.KEYCODE_DPAD_CENTER) return true; }
    return super.dispatchKeyEvent(e);
  }
  @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
    if (!e.isFromSource(InputDevice.SOURCE_JOYSTICK) || e.getAction() != MotionEvent.ACTION_MOVE || !isPad(e.getDevice())) return super.dispatchGenericMotionEvent(e);
    use(e.getDeviceId()); ax = e.getAxisValue(MotionEvent.AXIS_X); ay = e.getAxisValue(MotionEvent.AXIS_Y); rx = e.getAxisValue(MotionEvent.AXIS_Z); ry = e.getAxisValue(MotionEvent.AXIS_RZ);
    int h = (e.getAxisValue(MotionEvent.AXIS_HAT_Y) < -0.5f ? 1 << 12 : 0) | (e.getAxisValue(MotionEvent.AXIS_HAT_Y) > 0.5f ? 1 << 13 : 0) | (e.getAxisValue(MotionEvent.AXIS_HAT_X) < -0.5f ? 1 << 14 : 0) | (e.getAxisValue(MotionEvent.AXIS_HAT_X) > 0.5f ? 1 << 15 : 0); if (h != hat) { buttons = buttons & ~(15 << 12) | h; hat = h; }
    boolean l = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE)) > 0.35f, r = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS)) > 0.35f;
    if (l != lt) { lt = l; buttons = l ? buttons | 64 : buttons & ~64; } if (r != rt) { rt = r; buttons = r ? buttons | 128 : buttons & ~128; } return true;
  }

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state); getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) { WindowManager.LayoutParams p = getWindow().getAttributes(); p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; getWindow().setAttributes(p); }
    vibrator = Build.VERSION.SDK_INT >= 31 ? ((VibratorManager) getSystemService(VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator() : (Vibrator) getSystemService(VIBRATOR_SERVICE);
    nearby = new Nearby(this); inputs = (InputManager) getSystemService(Context.INPUT_SERVICE); inputs.registerInputDeviceListener(this, null); findPad();
    web = new WebView(this); web.setBackgroundColor(0xFF23204A); web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setHapticFeedbackEnabled(false);
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setTextZoom(100);
    web.addJavascriptInterface(new Bridge(), "TouchlineNative"); setContentView(web); if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back); web.loadUrl("file:///android_asset/index.html");
  }
  private void back() { web.evaluateJavascript("window.touchlineBack ? touchlineBack() : 'exit'", (r) -> { if (r != null && r.contains("exit")) finish(); }); }
  @SuppressWarnings("deprecation") @Override public void onBackPressed() { back(); }
  @SuppressWarnings("deprecation") private void immersive() { getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION); }
  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); else clear(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); immersive(); }
  @Override protected void onPause() { clear(); if (vibrator != null) vibrator.cancel(); web.onPause(); super.onPause(); }
  @Override protected void onDestroy() { inputs.unregisterInputDeviceListener(this); nearby.look(false); synchronized (this) { stopHost(); } web.destroy(); super.onDestroy(); }
}
