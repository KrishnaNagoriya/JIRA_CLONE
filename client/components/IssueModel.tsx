"use client";

import { getErrorMessage } from "@/lib/errorMessage";
import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Textarea } from "./ui/textarea";
import { Badge } from "./ui/badge";
import axiosInstance from "@/lib/axiosInstance";
import { useAuth } from "@/lib/AuthContext";
import { Input } from "./ui/input";

const priorityLabels: Record<string, string> = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

const typeIcons: Record<string, string> = {
  BUG: "🐛",
  TASK: "✔️",
  STORY: "📖",
};

const IssueModel = ({ issue, isOpen, onClose }: any) => {
  const { user } = useAuth();

  const [assignee, setAssignee] = useState<any>(null);
  const [commentText, setCommentText] = useState("");
  const [loading, setLoading] = useState(false);
  const [localIssue, setLocalIssue] = useState<any>(null);
  const [subtasks, setSubtasks] = useState<any[]>([]);
  const [newSubtask, setNewSubtask] = useState("");
  const [projectIssues, setProjectIssues] = useState<any[]>([]);
  const [blockerChoice, setBlockerChoice] = useState("");
  const doneCount = subtasks.filter((s) => s.status === "DONE").length;
  const blockedByIds: string[] = localIssue?.blockedByIds ?? [];
  const blockers = projectIssues.filter((i) => blockedByIds.includes(i.id));
  const blockerOptions = projectIssues.filter(
    (i) => i.id !== localIssue?.id && !blockedByIds.includes(i.id),
  );

  const loadSubtasks = async (issueId: string) => {
    try {
      const res = await axiosInstance.get(`/api/issues/${issueId}/subtasks`);
      setSubtasks(res.data);
    } catch (err) {
      console.error("Failed to load subtasks", err);
    }
  };

  useEffect(() => {
    if (!isOpen || !issue?.id) {
      setSubtasks([]);
      return;
    }
    loadSubtasks(issue.id);
  }, [isOpen, issue?.id]);

  const loadProjectIssues = async (projectId: string) => {
    try {
      const res = await axiosInstance.get(`/api/issues/project/${projectId}`);
      setProjectIssues(res.data);
    } catch (err) {
      console.error("Failed to load project issues", err);
    }
  };

  useEffect(() => {
    if (!isOpen || !issue?.projectId) {
      setProjectIssues([]);
      return;
    }
    loadProjectIssues(issue.projectId);
  }, [isOpen, issue?.projectId]);

  useEffect(() => {
    if (!isOpen || !issue?.id) {
      setLocalIssue(null);
      return;
    }

    setLoading(true);
    setLocalIssue(issue);
    setLoading(false);
  }, [isOpen, issue]);

  useEffect(() => {
    if (!localIssue?.assigneeId) {
      setAssignee(null);
      return;
    }

    const fetchAssignee = async () => {
      try {
        const res = await axiosInstance.get(
          `/api/users/${localIssue.assigneeId}`,
        );
        setAssignee(res.data);
      } catch (err) {
        console.error("Failed to load assignee", err);
        setAssignee(null);
      }
    };

    fetchAssignee();
  }, [localIssue?.assigneeId]);

  const addSubtask = async () => {
    if (!newSubtask.trim() || !localIssue) return;
    try {
      await axiosInstance.post("/api/issues", {
        title: newSubtask.trim(),
        description: "",
        type: "TASK",
        priority: "MEDIUM",
        status: "TODO",
        parentId: localIssue.id,
        reporterId: user?.id,
        order: 0,
      });
      setNewSubtask("");
      loadSubtasks(localIssue.id);
    } catch (err: any) {
      alert(getErrorMessage(err, "Could not add subtask"));
    }
  };

  const addBlocker = async () => {
    if (!blockerChoice || !localIssue) return;
    try {
      const res = await axiosInstance.post(
        `/api/issues/${localIssue.id}/blockers`,
        { blockerId: blockerChoice },
      );
      setLocalIssue((prev: any) => ({
        ...prev,
        blockedByIds: res.data.blockedByIds,
      }));
      setBlockerChoice("");
    } catch (err: any) {
      console.error("addBlocker failed", err.response?.status, err.response?.data);
      alert(getErrorMessage(err, "Could not add blocker"));
    }
  };

  const removeBlocker = async (blockerId: string) => {
    if (!localIssue) return;
    try {
      const res = await axiosInstance.delete(
        `/api/issues/${localIssue.id}/blockers/${blockerId}`,
      );
      setLocalIssue((prev: any) => ({
        ...prev,
        blockedByIds: res.data.blockedByIds,
      }));
    } catch (err: any) {
      alert(getErrorMessage(err, "Could not move this issue"));
    }
  };

  const saveComment = async () => {
    if (!commentText.trim() || !user || !localIssue) return;

    try {
      setLoading(true);

      const updatedComments = [
        ...(localIssue.comments || []),
        commentText.trim(),
      ];

      await axiosInstance.put(`/api/issues/${localIssue.id}`, {
        title: localIssue.title,
        description: localIssue.description,
        type: localIssue.type,
        priority: localIssue.priority,
        status: localIssue.status,
        projectId: localIssue.projectId,
        reporterId: localIssue.reporterId,
        assigneeId: localIssue.assigneeId,
        sprintId: localIssue.sprintId ?? null,
        order: localIssue.order ?? 0,
        comments: updatedComments,
        updatedAt: new Date().toISOString(),
      });

      setLocalIssue((prev: any) => ({
        ...prev,
        comments: updatedComments,
      }));

      setCommentText("");
    } catch (err) {
      console.error("Failed to save comment", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-0 gap-0 border-none shadow-2xl">
        <DialogHeader className="p-4 border-b">
          <DialogTitle className="text-sm font-semibold text-[#5E6C84]">
            {localIssue?.title ?? "Loading issue..."}
          </DialogTitle>
        </DialogHeader>

        {!localIssue || loading ? (
          <div className="flex h-64 items-center justify-center text-sm text-[#6B778C]">
            Loading issue...
          </div>
        ) : (
          <div className="flex flex-col md:flex-row">
            <div className="flex-1 p-6">
              <h2 className="text-2xl font-semibold mb-4">
                {localIssue.title}
              </h2>

              <h3 className="text-sm font-semibold mb-2">Description</h3>
              <p className="text-sm text-[#42526E] mb-8">
                {localIssue.description || "No description"}
              </p>

              <h3 className="text-sm font-semibold mb-2">
                Subtasks{" "}
                {subtasks.length > 0 &&
                  `(${doneCount}/${subtasks.length} done)`}
              </h3>

              {subtasks.length > 0 && (
                <div className="h-2 w-full rounded bg-[#DFE1E6] mb-3">
                  <div
                    className="h-2 rounded bg-[#36B37E]"
                    style={{ width: `${(doneCount / subtasks.length) * 100}%` }}
                  />
                </div>
              )}

              <div className="space-y-2 mb-3">
                {subtasks.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-md border border-[#DFE1E6] p-2 text-sm"
                  >
                    <span
                      className={
                        s.status === "DONE" ? "line-through text-[#6B778C]" : ""
                      }
                    >
                      {s.title}
                    </span>
                    <Badge>{s.status}</Badge>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 mb-8">
                <Input
                  placeholder="Add a subtask..."
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                />
                <Button
                  size="sm"
                  className="bg-[#0052CC] text-white"
                  disabled={!newSubtask.trim()}
                  onClick={addSubtask}
                >
                  Add
                </Button>
              </div>

              <h3 className="text-sm font-semibold mb-2">Blocked by</h3>

              <div className="space-y-2 mb-3">
                {blockers.length === 0 && (
                  <p className="text-sm text-[#6B778C]">
                    Not blocked by any issue
                  </p>
                )}
                {blockers.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-md border border-[#DFE1E6] p-2 text-sm"
                  >
                    <span
                      className={
                        b.status === "DONE" ? "line-through text-[#6B778C]" : ""
                      }
                    >
                      {b.title}
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge>{b.status}</Badge>
                      <button
                        className="text-xs text-[#DE350B]"
                        onClick={() => removeBlocker(b.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 mb-8">
                <select
                  className="flex-1 rounded-md border border-[#DFE1E6] p-2 text-sm"
                  value={blockerChoice}
                  onChange={(e) => setBlockerChoice(e.target.value)}
                >
                  <option value="">
                    Select an issue that blocks this one...
                  </option>
                  {blockerOptions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.title}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  className="bg-[#0052CC] text-white"
                  disabled={!blockerChoice}
                  onClick={addBlocker}
                >
                  Add
                </Button>
              </div>

              <h3 className="text-sm font-semibold mb-4">
                Comments ({localIssue.comments?.length || 0})
              </h3>

              <div className="space-y-4 mb-6">
                {localIssue.comments?.length > 0 ? (
                  <div className="space-y-3">
                    {localIssue.comments.map(
                      (comment: string, index: number) => (
                        <div
                          key={index}
                          className="rounded-md border border-[#DFE1E6] bg-[#F4F5F7] p-3"
                        >
                          <p className="text-sm text-[#172B4D] whitespace-pre-wrap">
                            {comment}
                          </p>
                        </div>
                      ),
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-[#6B778C] italic">
                    No comments yet
                  </p>
                )}
              </div>

              <div className="flex gap-3">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={user?.avatar} />
                  <AvatarFallback>ME</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <Textarea
                    placeholder="Add a comment..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                  />

                  <div className="flex justify-end mt-2">
                    <Button
                      size="sm"
                      className="bg-[#0052CC] text-white"
                      disabled={!commentText.trim() || loading}
                      onClick={saveComment}
                    >
                      Save
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <div className="w-full md:w-[280px] p-6 border-l">
              <div className="space-y-5">
                <div>
                  <h3 className="text-xs font-bold uppercase mb-1">Status</h3>
                  <Badge>{localIssue.status}</Badge>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase mb-1">Type</h3>
                  <span>
                    {typeIcons[localIssue.type]} {localIssue.type}
                  </span>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase mb-1">Priority</h3>
                  <Badge>{priorityLabels[localIssue.priority]}</Badge>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase mb-1">Assignee</h3>
                  {assignee ? (
                    <div className="flex items-center gap-2">
                      <Avatar className="h-6 w-6">
                        <AvatarImage src={assignee.avatar} />
                        <AvatarFallback>
                          {assignee.name?.[0] ?? "U"}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm">{assignee.name}</span>
                    </div>
                  ) : (
                    <p className="text-sm italic">Unassigned</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default IssueModel;
