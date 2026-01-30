package com.parkease.model;

import org.springframework.core.convert.converter.Converter;
import org.springframework.data.convert.ReadingConverter;
import org.springframework.data.convert.WritingConverter;
import org.springframework.stereotype.Component;

public enum Role {
    USER,
    ADMIN;

    public static Role fromString(String value) {
        if (value == null) {
            return USER;
        }
        return switch (value.toUpperCase()) {
            case "ADMIN" -> ADMIN;
            default -> USER;
        };
    }

    @ReadingConverter
    @Component
    public static class StringToRoleConverter implements Converter<String, Role> {
        @Override
        public Role convert(String source) {
            return Role.fromString(source);
        }
    }

    @WritingConverter
    @Component
    public static class RoleToStringConverter implements Converter<Role, String> {
        @Override
        public String convert(Role source) {
            return source.name();
        }
    }
}
