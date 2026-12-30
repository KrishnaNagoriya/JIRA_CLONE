"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosInstance";
import {
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  Plus,
  Share2,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import { getErrorMessage } from "@/lib/errorMessage";

const Page = () => {
  const { selectedProject, user } = useAuth();

  const [issues, setIssues] = useState<any[]>([]);
  const [activeSprint, setActiveSprint] = useState<any>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [sprintHours, setSprintHours] = useState(0);
  const [newSprintName, setNewSprintName] = useState("");

  const fetchData = async () => {
    if (!selectedProject?.id) return;

    try {
      setLoading(true);
      const issuesRes = await axiosInstance.get(
        `/api/issues/project/${selectedProject.id}`,
      );
      const sprintRes = await axiosInstance.get(
        `/api/sprints/project/${selectedProject.id}`,
      );

      const sprint = sprintRes.data?.[0] || null;
      setIssues(issuesRes.data);
      setActiveSprint(sprint);

      if (sprint) {
        const totalRes = await axiosInstance.get(
          `/api/worklogs/sprint/${sprint.id}/total`,
        );
        setSprintHours(totalRes.data.hours);
      } else {
        setSprintHours(0);
      }
    } catch (err) {
      console.error("Failed to load backlog", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedProject?.id]);

  const createIssue = async () => {
    if (!newTitle.trim() || !selectedProject || !user) return;

    try {
      await axiosInstance.post("/api/issues", {
        title: newTitle,
        projectId: selectedProject.id,
        status: "TODO",
        priority: "MEDIUM",
        type: "TASK",
        reporterId: user.id,
        sprintId: null,
      });

      setNewTitle("");
      setIsCreating(false);
      fetchData();
    } catch (err) {
      console.error("Failed to create issue", err);
    }
  };

  const createSprint = async () => {
    if (!newSprintName.trim() || !selectedProject) return;
    try {
      await axiosInstance.post("/api/sprints", {
        name: newSprintName.trim(),
        projectId: selectedProject.id,
        goal: "",
      });
      setNewSprintName("");
      fetchData();
    } catch (err: any) {
      alert(getErrorMessage(err, "Could not create sprint"));
    }
  };

  const moveToSprint = async (issueId: string) => {
    if (!activeSprint) return;
    try {
      await axiosInstance.put(
        `/api/sprints/${activeSprint.id}/issue/${issueId}`,
      );
      fetchData();
    } catch (err: any) {
      alert(getErrorMessage(err, "Could not move the issue to the sprint"));
    }
  };

  const backlogIssues = issues.filter((issue) => !issue.sprintId);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-[#6B778C]">
        Loading backlog...
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col p-6 overflow-hidden">
      <div className="mb-6 flex flex-col gap-4">
        <div className="flex items-center gap-2 text-sm text-[#5E6C84]">
          <span>Projects</span>
          <ChevronRight className="h-4 w-4" />
          <span>{selectedProject?.name}</span>
          <ChevronRight className="h-4 w-4" />
          <span>Backlog</span>
        </div>

        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-[#172B4D]">Backlog</h1>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon">
              <Share2 className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6 pr-2">
        {!activeSprint && (
          <div className="flex gap-2 rounded-md border border-dashed border-[#8993A4] p-3">
            <input
              className="flex-1 rounded border border-[#DFE1E6] p-1 text-sm"
              placeholder="Sprint name, for example Sprint 1"
              value={newSprintName}
              onChange={(e) => setNewSprintName(e.target.value)}
            />
            <Button
              size="sm"
              className="bg-[#0052CC] text-white"
              disabled={!newSprintName.trim()}
              onClick={createSprint}
            >
              Create sprint
            </Button>
          </div>
        )}

        {activeSprint && (
          <SprintSection
            sprint={activeSprint}
            hours={sprintHours}
            issues={issues.filter(
              (issue) => issue.sprintId === activeSprint.id,
            )}
          />
        )}

        <section>
          <SectionHeader title="Backlog" count={backlogIssues.length} />

          <div className="border border-t-0 rounded-b-md divide-y">
            {backlogIssues.map((issue) => (
              <BacklogItem
                key={issue.id}
                issue={issue}
                onMove={activeSprint ? () => moveToSprint(issue.id) : undefined}
              />
            ))}

            {isCreating ? (
              <form
                className="p-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  createIssue();
                }}
              >
                <input
                  autoFocus
                  className="w-full p-1 border-2 border-[#0052CC] rounded text-sm"
                  value={newTitle}
                  onChange={(event) => setNewTitle(event.target.value)}
                  onBlur={() => !newTitle && setIsCreating(false)}
                />
              </form>
            ) : (
              <CreateIssueRow onClick={() => setIsCreating(true)} />
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

const SectionHeader = ({ title, count, extra }: any) => (
  <div className="flex items-center justify-between bg-[#F4F5F7] p-3 rounded-t-md border-b">
    <div className="flex items-center gap-2">
      <ChevronDown className="h-4 w-4" />
      <span className="font-semibold">{title}</span>
      <span className="text-xs text-[#5E6C84]">{count} issues</span>
    </div>
    {extra && (
      <span className="text-xs font-medium text-[#5E6C84]">{extra}</span>
    )}
  </div>
);

const SprintSection = ({ sprint, issues, hours }: any) => (
  <section>
    <SectionHeader
      title={sprint.name}
      count={issues.length}
      extra={`${hours} h logged`}
    />
    <div className="border border-t-0 rounded-b-md divide-y">
      {issues.map((issue: any) => (
        <BacklogItem key={issue.id} issue={issue} />
      ))}
    </div>
  </section>
);

const CreateIssueRow = ({ onClick }: any) => (
  <div className="p-2 hover:bg-[#F4F5F7] cursor-pointer" onClick={onClick}>
    <div className="flex items-center gap-2 text-sm text-[#5E6C84]">
      <Plus className="h-4 w-4" />
      Create issue
    </div>
  </div>
);

const BacklogItem = ({ issue, onMove }: any) => {
  const priorityMap = {
    HIGH: "text-red-500",
    MEDIUM: "text-orange-500",
    LOW: "text-blue-500",
  };

  const priorityColor =
    priorityMap[issue.priority as keyof typeof priorityMap] || "text-gray-500";

  return (
    <div className="flex items-center justify-between p-3 hover:bg-[#F4F5F7] group">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-4 w-4 rounded bg-blue-500" />
        <span className="text-sm text-[#5E6C84]">{issue.key}</span>
        <span className="truncate">{issue.title}</span>
      </div>

      <div className="flex items-center gap-4 opacity-0 group-hover:opacity-100">
        {onMove && !issue.parentId && (
          <button className="text-xs text-[#0052CC]" onClick={onMove}>
            Move to sprint
          </button>
        )}
        <span className={`text-xs font-bold ${priorityColor}`}>
          {issue.priority}
        </span>
        <Avatar className="h-6 w-6">
          <AvatarImage src={issue.assignee?.avatar} />
          <AvatarFallback>U</AvatarFallback>
        </Avatar>
      </div>
    </div>
  );
};

export default Page;
