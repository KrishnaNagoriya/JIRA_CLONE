package com.example.jira.model;

import java.time.Instant;

import org.bson.types.ObjectId;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "worklogs")
public class WorkLog {
    @Id
    private ObjectId id;

    private String issueId;
    private String userId;
    private String date;
    private int minutes;
    private String description;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    public String getId() {
        return id != null ? id.toHexString() : null;
    }
    public void setId(ObjectId id) { this.id = id; }

    public String getIssueId() { return issueId; }
    public void setIssueId(String issueId) { this.issueId = issueId; }

     public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

     public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }

     public int getMinutes() { return minutes; }
    public void setMinutes(int minutes) { this.minutes = minutes; }

     public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
