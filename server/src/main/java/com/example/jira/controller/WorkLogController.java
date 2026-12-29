package com.example.jira.controller;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;

import org.bson.types.ObjectId;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.example.jira.model.AuditLog;
import com.example.jira.model.Issue;
import com.example.jira.model.WorkLog;
import com.example.jira.repository.AuditLogRepository;
import com.example.jira.repository.IssueRepository;
import com.example.jira.repository.ProjectRepository;
import com.example.jira.repository.WorkLogRepository;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api/worklogs")
public class WorkLogController {

    private final WorkLogRepository workLogRepository;
    private final AuditLogRepository auditLogRepository;
    private final IssueRepository issueRepository;
    private final ProjectRepository projectRepository;

    public WorkLogController(WorkLogRepository workLogRepository, AuditLogRepository auditLogRepository,
            IssueRepository issueRepository, ProjectRepository projectRepository) {
        this.workLogRepository = workLogRepository;
        this.auditLogRepository = auditLogRepository;
        this.issueRepository = issueRepository;
        this.projectRepository = projectRepository;
    }

    @PostMapping
    public WorkLog create(@RequestParam String userId, @RequestBody WorkLog body) {
        Issue issue = findIssue(body.getIssueId());
        checkCanModify(issue, userId);
        validate(body);

        WorkLog log = new WorkLog();
        log.setIssueId(issue.getId());
        log.setUserId(userId);
        log.setDate(body.getDate());
        log.setMinutes(body.getMinutes());
        log.setDescription(body.getDescription().trim());

        WorkLog saved = workLogRepository.save(log);
        audit("CREATE", saved, userId, describe(saved));
        return saved;
    }

    @GetMapping("/issue/{issueId}")
    public List<WorkLog> listForIssue(@PathVariable String issueId) {
        return workLogRepository.findByIssueIdOrderByDateDescCreatedAtDesc(issueId);
    }

    @GetMapping("/issue/{issueId}/total")
    public Map<String, Object> issueTotal(@PathVariable String issueId) {
        int minutes = workLogRepository.findByIssueIdOrderByDateDescCreatedAtDesc(issueId)
                .stream().mapToInt(WorkLog::getMinutes).sum();
        return totals(minutes);
    }

    @GetMapping("/sprint/{sprintId}/total")
    public Map<String, Object> sprintTotal(@PathVariable String sprintId) {
        List<String> issueIds = issueRepository.findBySprintId(sprintId)
                .stream().map(Issue::getId).toList();
        int minutes = issueIds.isEmpty() ? 0
                : workLogRepository.findByIssueIdIn(issueIds)
                        .stream().mapToInt(WorkLog::getMinutes).sum();
        return totals(minutes);
    }

    @GetMapping("/{id}/audit")
    public List<AuditLog> auditTrail(@PathVariable String id) {
        return auditLogRepository.findByEntityIdOrderByCreatedAtDesc(id);
    }

    @PutMapping("/{id}")
    public WorkLog update(@PathVariable String id,
            @RequestParam String userId,
            @RequestParam(defaultValue = "false") boolean confirm,
            @RequestBody WorkLog body) {
        WorkLog log = findLog(id);
        Issue issue = findIssue(log.getIssueId());
        checkCanModify(issue, userId);
        if (!confirm)
            throw bad("Please confirm this change (confirm=true)");

        body.setIssueId(log.getIssueId());
        validate(body);

        String before = describe(log);
        log.setDate(body.getDate());
        log.setMinutes(body.getMinutes());
        log.setDescription(body.getDescription().trim());
        log.setUpdatedAt(Instant.now());

        WorkLog saved = workLogRepository.save(log);
        audit("UPDATE", saved, userId, "Before: " + before + " | After: " + describe(saved));
        return saved;
    }

    @DeleteMapping("/{id}")
    public Map<String, String> delete(@PathVariable String id, @RequestParam String userId,
            @RequestParam(defaultValue = "false") boolean confirm) {
        WorkLog log = findLog(id);
        Issue issue = findIssue(log.getIssueId());
        checkCanModify(issue, userId);
        if (!confirm)
            throw bad("Please confirm this deletion (confirm=true)");

        workLogRepository.deleteById(new ObjectId(id));
        audit("DELETE", log, userId, "Deleted: " + describe(log));
        return Map.of("deleted", id);
    }

    private ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private Issue findIssue(String id) {
        if (id == null || !ObjectId.isValid(id))
            throw bad("A valid issueId is required");
        return issueRepository.findById(new ObjectId(id))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Issue not found"));
    }

    private WorkLog findLog(String id) {
        if (!ObjectId.isValid(id))
            throw bad("Invalid work log id");
        return workLogRepository.findById(new ObjectId(id))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Work log not found"));
    }

    private void checkCanModify(Issue issue, String userId) {
        if (userId == null || userId.isBlank())
            throw bad("userId is required");

        boolean isAssignee = userId.equals(issue.getAssigneeId());
        boolean isManager = false;
        if (issue.getProjectId() != null && ObjectId.isValid(issue.getProjectId())) {
            isManager = projectRepository.findById(new ObjectId(issue.getProjectId()))
                    .map(p -> userId.equals(p.getOwnerId()))
                    .orElse(false);
        }
        if (!isAssignee && !isManager) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Only the assignee or the project manager can change time entries");
        }
    }

    private void validate(WorkLog log) {
        if (log.getMinutes() <= 0)
            throw bad("Time must be more than 0 minutes");
        if (log.getDescription() == null || log.getDescription().isBlank())
            throw bad("Description is required");
        if (log.getDate() == null)
            throw bad("Date is required");

        LocalDate day;
        try {
            day = LocalDate.parse(log.getDate());
        } catch (DateTimeParseException e) {
            throw bad("Date must look like 2026-12-27");
        }
        if (day.isAfter(LocalDate.now(ZoneId.of("Asia/Kolkata")))) {
            throw bad("You cannot log time for a future date");
        }
    }

    private String describe(WorkLog l) {
        return l.getMinutes() + " min on " + l.getDate() + ": " + l.getDescription();
    }

    private void audit(String action, WorkLog log, String userId, String details) {
        AuditLog a = new AuditLog();
        a.setAction(action);
        a.setEntityType("WORKLOG");
        a.setEntityId(log.getId());
        a.setUserId(userId);
        a.setDetails(details);
        auditLogRepository.save(a);
    }

    private Map<String, Object> totals(int minutes) {
        return Map.<String, Object>of(
                "minutes", minutes,
                "hours", Math.round(minutes / 60.0 * 100) / 100.0);
    }
}
