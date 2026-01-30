package com.parkease;

import jakarta.annotation.PostConstruct;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.TimeZone;

@SpringBootApplication
@EnableScheduling
public class ParkEaseApplication {

    public static void main(String[] args) {
        // Set default timezone to UTC to match frontend ISO dates
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        SpringApplication.run(ParkEaseApplication.class, args);
    }
    
    @PostConstruct
    public void init() {
        // Ensure timezone is set to UTC
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
    }
}
