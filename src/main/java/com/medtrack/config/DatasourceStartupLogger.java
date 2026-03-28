package com.medtrack.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Logs which MySQL database the app uses so it matches what you open in MySQL Workbench / CLI.
 */
@Component
@Order(0)
@Slf4j
public class DatasourceStartupLogger implements ApplicationRunner {

    private static final Pattern DB_FROM_URL = Pattern.compile("jdbc:mysql://[^/]+/([^?]+)");

    @Value("${spring.datasource.url}")
    private String jdbcUrl;

    @Value("${spring.datasource.username}")
    private String username;

    @Override
    public void run(ApplicationArguments args) {
        String schema = "unknown";
        Matcher m = DB_FROM_URL.matcher(jdbcUrl);
        if (m.find()) {
            schema = m.group(1);
        }
        log.warn("MedTrack is using MySQL schema [{}] as user [{}]", schema, username);
        log.warn("JDBC URL: {}", jdbcUrl);
        log.warn("In MySQL run: USE `{}`; SHOW TABLES; SELECT COUNT(*) FROM users; SELECT COUNT(*) FROM medicines;", schema);
    }
}
