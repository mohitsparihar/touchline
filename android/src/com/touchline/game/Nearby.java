package com.touchline.game;

import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.util.Log;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.ArrayDeque;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Announces a hosted game on the Wi-Fi, and lists the ones other phones announce. */
final class Nearby {
  private static final String TYPE = "_touchline._tcp.";
  private final NsdManager nsd; private final Map<String, JSONObject> found = new LinkedHashMap<>(); private final ArrayDeque<NsdServiceInfo> todo = new ArrayDeque<>();
  private NsdManager.RegistrationListener mine; private NsdManager.DiscoveryListener search; private boolean busy; private String myName = "";
  Nearby(Context c) { nsd = (NsdManager) c.getSystemService(Context.NSD_SERVICE); }

  synchronized void announce(String name, int port) {
    hush(); if (nsd == null) return; NsdServiceInfo i = new NsdServiceInfo(); i.setServiceName(name.isEmpty() ? "Touchline" : name); i.setServiceType(TYPE); i.setPort(port);
    mine = new NsdManager.RegistrationListener() {
      @Override public void onServiceRegistered(NsdServiceInfo s) { synchronized (Nearby.this) { myName = s.getServiceName(); } }
      @Override public void onRegistrationFailed(NsdServiceInfo s, int e) { Log.w("Touchline", "announce failed " + e); }
      @Override public void onServiceUnregistered(NsdServiceInfo s) { } @Override public void onUnregistrationFailed(NsdServiceInfo s, int e) { }
    };
    try { nsd.registerService(i, NsdManager.PROTOCOL_DNS_SD, mine); } catch (RuntimeException e) { Log.w("Touchline", "announce", e); mine = null; }
  }
  synchronized void hush() { if (mine != null) try { nsd.unregisterService(mine); } catch (RuntimeException ignored) { } mine = null; myName = ""; }

  synchronized void look(boolean on) {
    if (nsd == null || on == (search != null)) return;
    if (!on) { try { nsd.stopServiceDiscovery(search); } catch (RuntimeException ignored) { } search = null; found.clear(); todo.clear(); busy = false; return; }
    search = new NsdManager.DiscoveryListener() {
      @Override public void onDiscoveryStarted(String t) { } @Override public void onDiscoveryStopped(String t) { } @Override public void onStopDiscoveryFailed(String t, int e) { }
      @Override public void onStartDiscoveryFailed(String t, int e) { synchronized (Nearby.this) { search = null; } }
      @Override public void onServiceFound(NsdServiceInfo s) { synchronized (Nearby.this) { if (search == this && !s.getServiceName().equals(myName)) { todo.add(s); next(); } } }
      @Override public void onServiceLost(NsdServiceInfo s) { synchronized (Nearby.this) { found.remove(s.getServiceName()); } }
    };
    try { nsd.discoverServices(TYPE, NsdManager.PROTOCOL_DNS_SD, search); } catch (RuntimeException e) { search = null; }
  }
  /** Android looks up one address at a time. */
  @SuppressWarnings("deprecation") private void next() {
    if (busy || todo.isEmpty()) return; busy = true; NsdServiceInfo s = todo.poll();
    try { nsd.resolveService(s, new NsdManager.ResolveListener() {
      @Override public void onResolveFailed(NsdServiceInfo i, int e) { synchronized (Nearby.this) { busy = false; next(); } }
      @Override public void onServiceResolved(NsdServiceInfo i) { synchronized (Nearby.this) { InetAddress a = i.getHost(); if (a instanceof Inet4Address && search != null) try { found.put(i.getServiceName(), new JSONObject().put("name", i.getServiceName()).put("ip", a.getHostAddress())); } catch (JSONException ignored) { } busy = false; next(); } }
    }); } catch (RuntimeException e) { busy = false; }
  }
  synchronized String list() { return new JSONArray(found.values()).toString(); }

  /** This phone's address on the Wi-Fi or its own hotspot, or "" when it is on neither. */
  static String address() {
    String best = ""; int rank = 0;
    try { for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) { if (!n.isUp() || n.isLoopback()) continue; String k = n.getName(); int r = k.startsWith("wlan") || k.startsWith("swlan") ? 4 : k.startsWith("ap") || k.startsWith("softap") ? 3 : k.startsWith("eth") ? 2 : 0; if (r <= rank) continue; for (InetAddress a : Collections.list(n.getInetAddresses())) if (a instanceof Inet4Address && a.isSiteLocalAddress()) { best = a.getHostAddress(); rank = r; } } }
    catch (java.net.SocketException ignored) { } return best;
  }
}
