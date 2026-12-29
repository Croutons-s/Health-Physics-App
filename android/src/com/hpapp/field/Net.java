package com.hpapp.field;
import java.io.*;
import java.net.*;

/** The app's only network access: plain GETs of public NRC and eCFR pages for the update check. Sends nothing about the user. */
final class Net {
  static final int MAX = 8 * 1024 * 1024;
  static boolean allowed(URL u) { return "https".equals(u.getProtocol()) && ("www.nrc.gov".equals(u.getHost()) || "www.ecfr.gov".equals(u.getHost())) && (u.getPort() == -1 || u.getPort() == 443); }
  static byte[] get(String address) throws IOException {
    URL u = new URL(address);
    for (int hop = 0; hop < 5; hop++) {
      if (!allowed(u)) throw new IOException("Address not allowed");
      HttpURLConnection c = (HttpURLConnection) u.openConnection();
      c.setInstanceFollowRedirects(false); c.setConnectTimeout(15000); c.setReadTimeout(30000);
      c.setRequestProperty("User-Agent", "HPFieldReference (Android)");
      try {
        int code = c.getResponseCode();
        if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) { u = new URL(u, c.getHeaderField("Location")); continue; }
        if (code != 200) throw new IOException("HTTP " + code);
        try (InputStream in = c.getInputStream()) {
          ByteArrayOutputStream out = new ByteArrayOutputStream(); byte[] b = new byte[16384];
          for (int n; (n = in.read(b)) > 0;) { out.write(b, 0, n); if (out.size() > MAX) throw new IOException("Too large"); }
          return out.toByteArray();
        }
      } finally { c.disconnect(); }
    }
    throw new IOException("Too many redirects");
  }
}
