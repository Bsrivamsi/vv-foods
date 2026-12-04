package com.vvfoods.service;

import com.vvfoods.config.AppProps;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.stereotype.Service;
import java.util.Properties;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Sends plain-text emails over SMTP (MAIL_HOST / MAIL_PORT / MAIL_USERNAME / MAIL_PASSWORD / MAIL_FROM).
 * Works with Gmail (smtp.gmail.com:587 + an app password) or any SMTP relay (Brevo, SendGrid, Mailgun, Zoho…).
 * Mail goes out on a background thread so API response time never depends on the SMTP server.
 * When MAIL_HOST is not set, nothing is sent and the caller logs the content instead (development).
 */
@Service
public class MailService {
    private static final Logger log = LoggerFactory.getLogger(MailService.class);
    private final AppProps.Mail cfg;
    private final JavaMailSenderImpl sender;
    private final ExecutorService pool = Executors.newSingleThreadExecutor(r -> { Thread t = new Thread(r, "mail"); t.setDaemon(true); return t; });

    public MailService(AppProps props) {
        this.cfg = props.mail();
        if (cfg != null && cfg.configured()) {
            JavaMailSenderImpl s = new JavaMailSenderImpl();
            int port = cfg.port() == null ? 587 : cfg.port();
            s.setHost(cfg.host().trim());
            s.setPort(port);
            if (cfg.username() != null && !cfg.username().isBlank()) {
                s.setUsername(cfg.username().trim());
                s.setPassword(cfg.password() == null ? "" : cfg.password().replace(" ", "")); // Gmail app passwords are shown with spaces
            }
            Properties p = s.getJavaMailProperties();
            p.put("mail.transport.protocol", "smtp");
            p.put("mail.smtp.auth", String.valueOf(s.getUsername() != null));
            if (port == 465) p.put("mail.smtp.ssl.enable", "true");
            else { p.put("mail.smtp.starttls.enable", "true"); p.put("mail.smtp.starttls.required", String.valueOf(port == 587)); }
            p.put("mail.smtp.connectiontimeout", "10000");
            p.put("mail.smtp.timeout", "15000");
            p.put("mail.smtp.writetimeout", "15000");
            this.sender = s;
            log.info("Email enabled via {}:{}", cfg.host(), port);
        } else {
            this.sender = null;
            log.warn("MAIL_HOST is not set: password reset codes will be written to the server log instead of emailed.");
        }
    }

    public boolean enabled() { return sender != null; }

    /** Queue an email. Returns false (and sends nothing) when SMTP is not configured. */
    public boolean send(String to, String subject, String text) {
        if (sender == null || to == null || to.isBlank()) return false;
        String from = cfg.from() != null && !cfg.from().isBlank() ? cfg.from().trim()
                : cfg.username() != null && !cfg.username().isBlank() ? cfg.username().trim() : "no-reply@vvfoods.in";
        pool.submit(() -> {
            try {
                SimpleMailMessage m = new SimpleMailMessage();
                m.setFrom(from); m.setTo(to); m.setSubject(subject); m.setText(text);
                sender.send(m);
                log.info("Email '{}' sent to {}", subject, mask(to));
            } catch (Exception e) {
                log.error("Could not send email '{}' to {}: {}", subject, mask(to), e.getMessage());
            }
        });
        return true;
    }

    static String mask(String email) {
        int at = email.indexOf('@');
        return at <= 1 ? "***" + email.substring(Math.max(0, at)) : email.charAt(0) + "***" + email.substring(at);
    }
}
