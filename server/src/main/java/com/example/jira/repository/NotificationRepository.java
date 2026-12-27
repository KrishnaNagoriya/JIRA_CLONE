package com.example.jira.repository;

import java.util.List;

import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;

import com.example.jira.model.Notification;

public interface NotificationRepository extends MongoRepository<Notification, ObjectId> {
    List<Notification> findByUserIdOrderByCreatedAtDesc(String userId);
}