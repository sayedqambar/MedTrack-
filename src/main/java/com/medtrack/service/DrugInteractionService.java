package com.medtrack.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.medtrack.repository.MedicineRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class DrugInteractionService {

    private final MedicineRepository medicineRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private static final String OPENFDA_URL = "https://api.fda.gov/drug/label.json";
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    /**
     * For a given drug name, fetch its known interactions from OpenFDA,
     * then cross-check against the user's current medicine list.
     *
     * @return list of interaction warning strings (empty = no known interactions found)
     */
    public List<String> checkInteractions(Long userId, String drugName) {
        List<String> warnings = new ArrayList<>();

        // 1. Fetch raw interaction text from OpenFDA
        String interactionText = fetchInteractionText(drugName);
        if (interactionText == null || interactionText.isBlank()) return warnings;

        // 2. Get user's existing medicine names
        List<String> userDrugs = medicineRepository.findByUserUserId(userId)
                .stream()
                .map(m -> m.getName().toLowerCase(Locale.ROOT))
                .toList();

        if (userDrugs.isEmpty()) return warnings;

        // 3. Cross-check: does the interaction text mention any of the user's drugs?
        String lowerText = interactionText.toLowerCase(Locale.ROOT);
        for (String existingDrug : userDrugs) {
            // skip self-match
            if (existingDrug.equalsIgnoreCase(drugName)) continue;
            if (lowerText.contains(existingDrug)) {
                warnings.add("Possible interaction between \"" + capitalize(drugName)
                        + "\" and \"" + capitalize(existingDrug) + "\". Consult your doctor.");
            }
        }

        return warnings;
    }

    /**
     * Calls OpenFDA drug label API and returns the raw drug_interactions field text.
     */
    private String fetchInteractionText(String drugName) {
        try {
            String url = UriComponentsBuilder.fromHttpUrl(OPENFDA_URL)
                    .queryParam("search", "openfda.brand_name:\"" + drugName + "\"")
                    .queryParam("limit", "1")
                    .build()
                    .toUriString();

            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(6))
                    .GET()
                    .build();

            HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) return null;

            JsonNode root = objectMapper.readTree(resp.body());
            JsonNode results = root.path("results");
            if (!results.isArray() || results.isEmpty()) return null;

            JsonNode interactions = results.get(0).path("drug_interactions");
            if (interactions.isArray() && !interactions.isEmpty()) {
                return interactions.get(0).asText();
            }
        } catch (Exception e) {
            log.warn("OpenFDA lookup failed for '{}': {}", drugName, e.getMessage());
        }
        return null;
    }

    private String capitalize(String s) {
        if (s == null || s.isBlank()) return s;
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }
}
