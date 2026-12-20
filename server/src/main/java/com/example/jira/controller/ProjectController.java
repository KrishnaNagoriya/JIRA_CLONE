package com.example.jira.controller;

import java.util.List;

import org.bson.types.ObjectId;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.jira.dto.ProjectResponse;
import com.example.jira.model.Project;
import com.example.jira.model.User;
import com.example.jira.repository.ProjectRepository;
import com.example.jira.repository.UserRepository;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api/projects")
public class ProjectController {
    private final ProjectRepository projectrepository;
    private final UserRepository userrepository;

    public ProjectController(ProjectRepository projectrepository, UserRepository userrepository) {
        this.projectrepository = projectrepository;
        this.userrepository = userrepository;
    }

    @PostMapping
    public Project createProject(@RequestBody Project project) {
        return projectrepository.save(project);
    }

    @GetMapping
    public List<Project> getAllProjects() {
        return projectrepository.findAll();
    }

    @GetMapping("/{id}")
    public ProjectResponse getProjectById(@PathVariable String id) {
        Project project = projectrepository.findById(new ObjectId(id))
                .orElseThrow(() -> new RuntimeException("Project not found"));
        User owner = userrepository.findById(new ObjectId(project.getOwnerId())).orElse(null);
        List<ObjectId> memberObjectIds = project.getMemberIds().stream().map(ObjectId::new).toList();
        List<User> members = userrepository.findAllById(memberObjectIds);
        return new ProjectResponse(
                project.getId(),
                project.getName(),
                project.getDescription(),
                owner, members);
    }

    @PutMapping("/{id}")
    public Project updateproject(@PathVariable String id, @RequestBody Project updated) {
        Project project = projectrepository.findById(new ObjectId(id))
                .orElseThrow(() -> new RuntimeException("Project not found"));
        project.setName(updated.getName());
        project.setDescription(updated.getDescription());
        project.setMemberIds(updated.getMemberIds());
        return projectrepository.save(project);
    }

    @DeleteMapping("/{id}")
    public void deleteproject(@PathVariable String id) {
        projectrepository.deleteById(new ObjectId(id));
    }
}
