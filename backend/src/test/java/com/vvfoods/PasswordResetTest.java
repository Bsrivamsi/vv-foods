package com.vvfoods;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vvfoods.service.MailService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Forgot password: generic answers, emailed 6-digit code, attempt limits, throttling, old sessions signed out. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PasswordResetTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockBean MailService mail;

    /** 8 random digits for unique test mobile numbers (System.nanoTime() can be shorter than 13 digits on some machines). */
    private static String rnd8() { return String.format("%08d", java.util.concurrent.ThreadLocalRandom.current().nextInt(100_000_000)); }

    private JsonNode call(String method, String url, String token, Object body, int expect) throws Exception {
        var req = request(HttpMethod.valueOf(method), url).contentType(MediaType.APPLICATION_JSON);
        if (token != null) req.header("Authorization", "Bearer " + token);
        if (body != null) req.content(json.writeValueAsString(body));
        String s = mvc.perform(req).andExpect(status().is(expect)).andReturn().getResponse().getContentAsString();
        return s.isBlank() ? null : json.readTree(s);
    }

    private String codeFromLastEmail(String email) {
        ArgumentCaptor<String> text = ArgumentCaptor.forClass(String.class);
        verify(mail, atLeastOnce()).send(eq(email), anyString(), text.capture());
        Matcher m = Pattern.compile("code is: (\\d{6})").matcher(text.getValue());
        assertThat(m.find()).isTrue();
        return m.group(1);
    }

    @Test
    void resetWithEmailedCode() throws Exception {
        when(mail.enabled()).thenReturn(true);
        when(mail.send(anyString(), anyString(), anyString())).thenReturn(true);
        String email = "f" + UUID.randomUUID().toString().substring(0, 6) + "@example.com";
        String phone = "93" + rnd8();
        String token = call("POST", "/api/auth/register", null, Map.of("full_name", "Forgetful", "email", email, "phone", phone, "password", "Old12345"), 200).get("token").asText();

        String unknown = call("POST", "/api/auth/forgot", null, Map.of("identifier", "nobody-" + UUID.randomUUID() + "@example.com"), 200).get("message").asText();
        String known = call("POST", "/api/auth/forgot", null, Map.of("identifier", phone), 200).get("message").asText(); // by mobile number
        assertThat(known).isEqualTo(unknown); // does not reveal whether the account exists
        String code = codeFromLastEmail(email);

        // a second request within a minute is throttled (still the same generic answer, no new email)
        call("POST", "/api/auth/forgot", null, Map.of("identifier", email), 200);
        verify(mail, times(1)).send(eq(email), anyString(), anyString());

        String wrong = code.equals("000000") ? "111111" : "000000";
        call("POST", "/api/auth/reset", null, Map.of("identifier", email, "code", wrong, "new_password", "New12345"), 400);
        call("POST", "/api/auth/reset", null, Map.of("identifier", email, "code", code, "new_password", "weakpassword"), 400); // same rules as sign-up
        call("POST", "/api/auth/reset", null, Map.of("identifier", "nobody@example.com", "code", code, "new_password", "New12345"), 400);
        call("POST", "/api/auth/reset", null, Map.of("identifier", email, "code", code, "new_password", "New12345"), 200);

        call("GET", "/api/me", token, null, 401); // old sessions are signed out
        call("POST", "/api/auth/login", null, Map.of("identifier", email, "password", "Old12345"), 401);
        call("POST", "/api/auth/login", null, Map.of("identifier", email, "password", "New12345"), 200);
        call("POST", "/api/auth/reset", null, Map.of("identifier", email, "code", code, "new_password", "Again1234"), 400); // one-time
    }

    @Test
    void codeIsBurnedAfterFiveWrongAttempts() throws Exception {
        when(mail.enabled()).thenReturn(true);
        when(mail.send(anyString(), anyString(), anyString())).thenReturn(true);
        String email = "g" + UUID.randomUUID().toString().substring(0, 6) + "@example.com";
        call("POST", "/api/auth/register", null, Map.of("full_name", "Guesser", "email", email, "phone", "94" + rnd8(), "password", "Old12345"), 200);
        call("POST", "/api/auth/forgot", null, Map.of("identifier", email), 200);
        String code = codeFromLastEmail(email);
        String wrong = code.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) call("POST", "/api/auth/reset", null, Map.of("identifier", email, "code", wrong, "new_password", "New12345"), 400);
        call("POST", "/api/auth/reset", null, Map.of("identifier", email, "code", code, "new_password", "New12345"), 400);
        call("POST", "/api/auth/login", null, Map.of("identifier", email, "password", "Old12345"), 200);
    }
}
