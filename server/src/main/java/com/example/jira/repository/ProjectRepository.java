package com.example.jira.repository;

import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;
import com.example.jira.model.Project;

public interface ProjectRepository extends MongoRepository<Project, ObjectId> {

}
