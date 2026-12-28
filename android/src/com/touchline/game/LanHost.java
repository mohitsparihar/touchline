package com.touchline.game;

import android.util.Base64;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONArray;

/** A small WebSocket server so other phones on the Wi-Fi can join. It only passes messages; the game itself runs in the page. */
final class LanHost {
  private static final int MAX_CLIENTS = 12, MAX_MESSAGE = 4096, MAX_RATE = 240, MAX_WAITING = 5000;
  private final ServerSocket server;
  private final Map<Integer, Client> clients = new ConcurrentHashMap<>();
  private final ConcurrentLinkedQueue<JSONArray> inbox = new ConcurrentLinkedQueue<>();
  private final AtomicInteger waiting = new AtomicInteger(), ids = new AtomicInteger();
  private volatile boolean open = true;

  LanHost(int port) throws IOException {
    server = new ServerSocket(); server.setReuseAddress(true); server.bind(new InetSocketAddress(port));
    Thread t = new Thread(this::accept, "lan-accept"); t.setDaemon(true); t.start();
  }

  private void accept() {
    while (open) try {
      Socket s = server.accept(); InetAddress a = s.getInetAddress();
      if (clients.size() >= MAX_CLIENTS || !(a.isSiteLocalAddress() || a.isLoopbackAddress() || a.isLinkLocalAddress())) { s.close(); continue; }
      Client c = new Client(ids.incrementAndGet(), s); clients.put(c.id, c); c.start();
    } catch (IOException e) { if (!open) return; }
  }

  /** Everything that has arrived, as a list of [client, "msg" or "close", text]. */
  String poll() { JSONArray out = new JSONArray(), m; while ((m = inbox.poll()) != null) { waiting.decrementAndGet(); out.put(m); } return out.toString(); }
  void send(int id, String text) { Client c = clients.get(id); if (c != null) c.queue(frame(1, text.getBytes(StandardCharsets.UTF_8)), true); }
  void bin(int id, String b64) { Client c = clients.get(id); if (c != null) c.queue(frame(2, Base64.decode(b64, Base64.DEFAULT)), false); }
  void drop(int id) { Client c = clients.get(id); if (c != null) c.close(); }
  void stop() { open = false; try { server.close(); } catch (IOException ignored) { } for (Client c : clients.values()) c.close(); }
  private void tell(int id, String kind, String text) { if (waiting.get() > MAX_WAITING && !kind.equals("close")) return; waiting.incrementAndGet(); inbox.add(new JSONArray().put(id).put(kind).put(text)); }

  private static byte[] frame(int op, byte[] d) {
    int h = d.length < 126 ? 2 : 4; byte[] f = new byte[h + d.length]; f[0] = (byte) (0x80 | op);
    if (h == 2) f[1] = (byte) d.length; else { if (d.length > 65535) throw new IllegalArgumentException("message too long"); f[1] = 126; f[2] = (byte) (d.length >> 8); f[3] = (byte) d.length; }
    System.arraycopy(d, 0, f, h, d.length); return f;
  }

  private final class Client {
    final int id; final Socket sock; final LinkedBlockingQueue<byte[]> out = new LinkedBlockingQueue<>(400); volatile boolean live = true, ready;
    Client(int id, Socket s) { this.id = id; sock = s; }
    void start() { Thread r = new Thread(this::read, "lan-read"); r.setDaemon(true); r.start(); }
    /** Pictures of the match may be skipped when a phone falls behind. Messages may not. */
    void queue(byte[] f, boolean must) { if (!ready || !live) return; if (!must && out.size() > 12) return; if (!out.offer(f)) close(); }
    void write() { try { OutputStream o = sock.getOutputStream(); while (live) o.write(out.take()); } catch (IOException | InterruptedException e) { close(); } }
    void close() { if (!live) return; live = false; clients.remove(id); try { sock.close(); } catch (IOException ignored) { } out.clear(); out.offer(new byte[0]); if (ready) tell(id, "close", ""); }

    void read() {
      try {
        sock.setTcpNoDelay(true); sock.setSoTimeout(8000); InputStream in = new BufferedInputStream(sock.getInputStream()); if (!shake(in)) { close(); return; }
        sock.setSoTimeout(60000); ready = true; Thread w = new Thread(this::write, "lan-write"); w.setDaemon(true); w.start(); ByteArrayOutputStream whole = new ByteArrayOutputStream(); long t0 = 0; int n = 0;
        while (live) {
          int a = need(in), b = need(in), op = a & 15; long len = b & 127; if (len == 126) len = need(in) << 8 | need(in); else if (len == 127) break; if ((b & 128) == 0 || len > MAX_MESSAGE) break;
          byte[] k = new byte[4], d = new byte[(int) len]; full(in, k); full(in, d); for (int i = 0; i < d.length; i++) d[i] ^= k[i & 3];
          long t = System.currentTimeMillis(); if (t - t0 > 1000) { t0 = t; n = 0; } if (++n > MAX_RATE) break;
          if (op == 8) break; if (op == 9) { queue(frame(10, d), true); continue; } if (op == 10 || op == 2) continue; if (op == 1) whole.reset();
          if (whole.size() + d.length > MAX_MESSAGE) break; whole.write(d); if ((a & 128) != 0) tell(id, "msg", new String(whole.toByteArray(), StandardCharsets.UTF_8));
        }
      } catch (IOException e) { /* they left */ }
      close();
    }
    private int need(InputStream in) throws IOException { int v = in.read(); if (v < 0) throw new IOException("closed"); return v; }
    private void full(InputStream in, byte[] d) throws IOException { for (int i = 0; i < d.length; ) { int n = in.read(d, i, d.length - i); if (n < 0) throw new IOException("closed"); i += n; } }
    private boolean shake(InputStream in) throws IOException {
      StringBuilder s = new StringBuilder(); while (s.length() < 8192 && !(s.length() > 3 && s.substring(s.length() - 4).equals("\r\n\r\n"))) s.append((char) need(in)); String key = null;
      for (String l : s.toString().split("\r\n")) if (l.toLowerCase(java.util.Locale.ROOT).startsWith("sec-websocket-key:")) key = l.substring(18).trim(); if (key == null) return false;
      try { String ok = Base64.encodeToString(MessageDigest.getInstance("SHA-1").digest((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII)), Base64.NO_WRAP); sock.getOutputStream().write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + ok + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII)); return true; }
      catch (java.security.NoSuchAlgorithmException e) { return false; }
    }
  }
}
