package com.example.jira.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.example.jira.model.Issue;
import com.example.jira.repository.IssueRepository;
import com.example.jira.model.Notification;
import com.example.jira.repository.NotificationRepository;
import org.bson.types.ObjectId;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api/issues")
public class IssueController {
    private final IssueRepository issueRepository;
    private final NotificationRepository notificationRepository;

    public IssueController(IssueRepository issueRepository, NotificationRepository notificationRepository) {
        this.issueRepository = issueRepository;
        this.notificationRepository = notificationRepository;
    }

    private void notifyUnblocked(Issue done) {
        for (Issue waiting : issueRepository.findByBlockedByIdsContaining(done.getId())) {
            boolean allDone = issueRepository
                    .findAllById(toObjectIds(waiting.getBlockedByIds()))
                    .stream()
                    .allMatch(b -> "DONE".equals(b.getStatus()));

            String target = waiting.getAssigneeId() != null ? waiting.getAssigneeId() : waiting.getReporterId();

            if (allDone && target != null) {
                Notification n = new Notification();
                n.setUserId(target);
                n.setIssueId(waiting.getId());
                n.setMessage("\"" + waiting.getTitle() + "\"is now unblocked : \""
                        + done.getTitle() + "\" is done");
                notificationRepository.save(n);
            }
        }
    }

    private static final Set<String> VALID_STATUSES = Set.of("TODO", "IN_PROGRESS", "DONE");

    private void checkStatusIsValid(String status) {
        if(status != null && !VALID_STATUSES.contains(status)) {
            throw bad("Invalid status: " + status);
        }
    }

    @PostMapping
    public Issue createIssue(@RequestBody Issue issue) {
        checkStatusIsValid(issue.getStatus());
        if (issue.getParentId() != null) {
            Issue parent = issueRepository.findById(new ObjectId(issue.getParentId()))
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Parent issue not found"));

            if (parent.getParentId() != null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "A subtask cannot have its own subtask");
            }

            issue.setProjectId(parent.getProjectId());
            issue.setSprintId(parent.getSprintId());
        }
        return issueRepository.save(issue);
    }

    @GetMapping("project/{projectId}")
    public List<Issue> getIssuesByProject(@PathVariable String projectId) {
        return issueRepository.findByProjectId(projectId);
    }

    @GetMapping("/{id}/subtasks")
    public List<Issue> getSubtasks(@PathVariable String id) {
        return issueRepository.findByParentId(id);
    }

    @PostMapping("/{id}/blockers")
    public Issue addBlocker(@PathVariable String id,
            @RequestBody Map<String, String> body) {
        String blockerId = body.get("blockerId");
        Issue issue = findIssue(id);
        Issue blocker = findIssue(blockerId);

        if (id.equals(blockerId))
            throw bad("An issue cannot block itself");
        if (!Objects.equals(issue.getProjectId(), blocker.getProjectId()))
            throw bad("Both issue must be in the same project");
        if (issue.getBlockedByIds().contains(blockerId))
            throw bad("Already blocked by this issue");
        if (createsCycle(id, blockerId))
            throw bad("This would create a circular dependency");

        issue.getBlockedByIds().add(blockerId);
        return issueRepository.save(issue);
    }

    @DeleteMapping("/{id}/blockers/{blockerId}")
    public Issue removeBlocker(@PathVariable String id, @PathVariable String blockerId) {
        Issue issue = findIssue(id);
        issue.getBlockedByIds().remove(blockerId);
        return issueRepository.save(issue);
    }

    @GetMapping("/{id}")
    public Issue getIssueById(@PathVariable String id) {
        return issueRepository.findById(new ObjectId(id))
                .orElseThrow(() -> new RuntimeException("Issue not found"));
    }

    @PutMapping("/{id}")
    public Issue updateIssue(
            @PathVariable String id,
            @RequestBody Issue updated) {

        Issue issue = issueRepository.findById(new ObjectId(id))
                .orElseThrow(() -> new RuntimeException("Issue not found"));

                checkStatusIsValid(updated.getStatus());

        String oldStatus = issue.getStatus();

        if (updated.getStatus() != null && !updated.getStatus().equals(issue.getStatus())) {
            checkCanMoveTo(issue, updated.getStatus());
        }

        issue.setTitle(updated.getTitle());
        issue.setDescription(updated.getDescription());
        issue.setStatus(updated.getStatus());
        issue.setPriority(updated.getPriority());
        issue.setAssigneeId(updated.getAssigneeId());
        issue.setOrder(updated.getOrder());
        issue.setUpdatedAt(Instant.now());
        issue.setComments(updated.getComments());

        Issue saved = issueRepository.save(issue);

        if ("DONE".equals(saved.getStatus()) && !"DONE".equals(oldStatus)) {
            notifyUnblocked(saved);
        }
        return saved;
    }

    @DeleteMapping("/{id}")
    public void deleteIssue(@PathVariable String id) {
        issueRepository.deleteById(new ObjectId(id));
    }

    private void checkCanMoveTo(Issue issue, String newStatus) {
        if (!"TODO".equals(newStatus)) {
            List<String> openBlockers = issueRepository
                    .findAllById(toObjectIds(issue.getBlockedByIds()))
                    .stream()
                    .filter(b -> !"DONE".equals(b.getStatus()))
                    .map(Issue::getTitle)
                    .toList();
            if (!openBlockers.isEmpty()) {
                throw bad("Blocked by: " + String.join(", ", openBlockers));
            }
        }
        if ("DONE".equals(newStatus)) {
            long openSubtasks = issueRepository.findByParentId(issue.getId())
                    .stream()
                    .filter(sub -> !"DONE".equals(sub.getStatus()))
                    .count();

            if (openSubtasks > 0) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Complete " + openSubtasks + "open subtask(s) first");
            }
        }
    }

    private Issue findIssue(String id) {
        return issueRepository.findById(new ObjectId(id))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Issue not found"));
    }

    private ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private List<ObjectId> toObjectIds(List<String> ids) {
        if (ids == null)
            return List.of();
        return ids.stream().map(ObjectId::new).toList();
    }

    private boolean createsCycle(String issueId, String blockerId) {
        Deque<String> stack = new ArrayDeque<>(List.of(blockerId));
        Set<String> seen = new HashSet<>();
        while (!stack.isEmpty()) {
            String cur = stack.pop();
            if (cur.equals(issueId))
                return true;
            if (!seen.add(cur))
                continue;
            issueRepository.findById(new ObjectId(cur)).ifPresent(i -> {
                if (i.getBlockedByIds() != null)
                    stack.addAll(i.getBlockedByIds());
            });
        }
        return false;
    }

}