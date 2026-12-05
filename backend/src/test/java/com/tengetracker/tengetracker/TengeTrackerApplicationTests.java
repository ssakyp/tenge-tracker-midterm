package com.tengetracker.tengetracker;

import com.jayway.jsonpath.JsonPath;
import com.tengetracker.TengeTrackerApplication;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Runs against in-memory H2 (see src/test/resources/application.yaml), no Docker needed. */
@SpringBootTest(classes = TengeTrackerApplication.class)
@AutoConfigureMockMvc
class TengeTrackerApplicationTests {

    @Autowired
    private MockMvc mvc;

    private String signup(String username) throws Exception {
        String body = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + username + "\",\"password\":\"password123\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.username").value(username))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.accessToken");
    }

    @Test
    void publicAndProtectedEndpoints() throws Exception {
        mvc.perform(get("/api/categories")).andExpect(status().isOk());
        mvc.perform(get("/api/accounts")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/categories").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"X\",\"type\":\"EXPENSE\"}")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/accounts").header("Authorization", "Bearer not-a-jwt"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("Invalid token"));
    }

    @Test
    void loginOwnershipAndPasswordChange() throws Exception {
        String alice = signup("alice_test");
        String bob = signup("bob_test");

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"alice_test\",\"password\":\"wrong-password\"}"))
                .andExpect(status().isUnauthorized());

        String created = mvc.perform(post("/api/accounts").header("Authorization", "Bearer " + alice)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Alice wallet\",\"balance\":1000,\"currency\":\"KZT\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        Integer accountId = JsonPath.read(created, "$.id");

        mvc.perform(get("/api/accounts/" + accountId).header("Authorization", "Bearer " + bob))
                .andExpect(status().isForbidden());
        mvc.perform(patch("/api/accounts/" + accountId).header("Authorization", "Bearer " + alice)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Renamed\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Renamed"));

        String changed = mvc.perform(put("/api/users/me/password").header("Authorization", "Bearer " + alice)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"password123\",\"newPassword\":\"newPassword456\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String newToken = JsonPath.read(changed, "$.accessToken");

        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + alice))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + newToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("alice_test"));
    }

    @Test
    void transactionFilterSearchSortAndPagination() throws Exception {
        String token = signup("filter_test_user");
        String accBody = mvc.perform(post("/api/accounts").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Main\",\"balance\":10000,\"currency\":\"KZT\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        Integer accountId = JsonPath.read(accBody, "$.id");

        mvc.perform(post("/api/transactions").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"accountId\":" + accountId + ",\"amount\":500,\"type\":\"EXPENSE\",\"description\":\"Coffee at CoffeeBoom\",\"date\":\"2026-10-01\"}"))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/transactions").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"accountId\":" + accountId + ",\"amount\":2500,\"type\":\"EXPENSE\",\"description\":\"Groceries at Magnum\",\"date\":\"2026-10-03\"}"))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/transactions").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"accountId\":" + accountId + ",\"amount\":15000,\"type\":\"INCOME\",\"description\":\"Freelance payout\",\"date\":\"2026-10-02\"}"))
                .andExpect(status().isCreated());

        // Search + type filter + sort + pagination
        mvc.perform(get("/api/transactions")
                        .param("type", "EXPENSE")
                        .param("search", "magnum")
                        .param("sortBy", "amount")
                        .param("sortDir", "asc")
                        .param("page", "0")
                        .param("size", "1")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].description").value("Groceries at Magnum"));

        // Pagination page 0 size 2 of 3 total
        mvc.perform(get("/api/transactions")
                        .param("sortBy", "amount")
                        .param("sortDir", "asc")
                        .param("page", "0")
                        .param("size", "2")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].amount").value(500));

        // Invalid sortBy returns 400
        mvc.perform(get("/api/transactions")
                        .param("sortBy", "invalidField")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest());
    }
}
