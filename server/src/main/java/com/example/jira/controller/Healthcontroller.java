package com.example.jira.controller;

import org.bson.Document;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class Healthcontroller {

    @Autowired
    private MongoTemplate mongoTemplate;

    @GetMapping("/health")
    public String healthcheck() {
        try {
            mongoTemplate.getDb().runCommand(new Document("ping", 1));
            return "MongoDb connected Successfuly";
        } catch (Exception e) {
            return "MongoDB connected failed:" + e.getMessage();
            // TODO: handle exception
        }
    }
}
