export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  bio?: string;
  occupation?: string;
  department?: string;
  phone?: string;
  role: 'user' | 'admin' | 'employee';
  preferences?: UserPreferences;
}

export interface NotifPrefs {
  enabled: boolean;
  newIssue: boolean;
  issueComment: boolean;
  newTask: boolean;
  taskAssigned: boolean;
  newCalendarEvent: boolean;
  newDocument: boolean;
  newMember: boolean;
}

export interface UserPreferences {
  theme: 'light' | 'dark';
  notifications: NotifPrefs;
  emailDigest: 'daily' | 'weekly' | 'none';
  timezone: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: User;
  tokens: TokenPair;
}

// --- Projects ---
export type MemberRole = 'owner' | 'editor' | 'viewer';
export type ProjectStatus = 'active' | 'archived' | 'deleted';

export interface ProjectMember {
  userId: string;
  role: MemberRole;
  joinedAt: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
  parentId?: string;
  members: ProjectMember[];
  status: ProjectStatus;
  isPublic: boolean;
  tags: string[];
  color?: string;
  icon?: string;
  createdAt: string;
  updatedAt: string;
}

// --- Reports ---
export type ReportPeriod = 'weekly' | 'monthly' | 'custom';

export interface Report {
  id: string;
  title: string;
  content: string;
  projectId?: string;
  authorId: string;
  period: ReportPeriod;
  weekStart?: string;
  weekEnd?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

// --- Documents ---
export type DocStatus = 'draft' | 'published' | 'archived';
export type DocVisibility = 'private' | 'team' | 'public';

export interface Collaborator {
  userId: string;
  permission: 'view' | 'edit' | 'admin';
}

export interface Document {
  id: string;
  title: string;
  slug?: string;
  content: string;
  projectId: string;
  authorId: string;
  description?: string;
  status: DocStatus;
  visibility: DocVisibility;
  tags: string[];
  attachedFiles: string[];
  version: number;
  viewCount: number;
  collaborators: Collaborator[];
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface DocumentHistory {
  id: string;
  documentId: string;
  content: string;
  editedBy: string;
  changeDescription?: string;
  version: number;
  createdAt: string;
}

// --- Tasks ---
export type TaskStatus = 'todo' | 'in-progress' | 'review' | 'done' | 'cancelled';
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';

export interface TaskComment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  createdAt?: string;
}

export interface ReviewRequest {
  id: string;
  requestedBy: string;
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  status: 'pending' | 'approved' | 'changes_requested';
  comment?: string;
}

export type ActivityEventType = 'status_changed' | 'review_requested' | 'review_submitted';

export interface ActivityEvent {
  id: string;
  type: ActivityEventType;
  userId: string;
  createdAt: string;
  fromStatus?: string;
  toStatus?: string;
  decision?: 'approved' | 'changes_requested';
  comment?: string;
}

export interface ReportTemplate {
  id: string;
  name: string;
  icon: string;
  desc: string;
  content: string;
  isDefault: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  number?: number;
  title: string;
  description?: string;
  projectId: string;
  createdBy: string;
  assignedTo: string[];
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string;
  startDate?: string;
  estimatedHours?: number;
  actualHours?: number;
  tags: string[];
  attachedDocuments: string[];
  attachedFiles: string[];
  checklist: ChecklistItem[];
  reviewRequests: ReviewRequest[];
  comments: TaskComment[];
  activities: ActivityEvent[];
  subtasks: string[];
  createdAt: string;
  updatedAt: string;
}

// --- Calendar ---
export type AttendeeStatus = 'pending' | 'accepted' | 'declined' | 'tentative';

export interface Attendee {
  userId: string;
  status: AttendeeStatus;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  timezone?: string;
  location?: string;
  createdBy: string;
  attendees: Attendee[];
  projectId?: string;
  relatedTaskId?: string;
  relatedDocId?: string;
  isRecurring: boolean;
  recurrenceRule?: string;
  reminderMinutes: number[];
  color?: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

// --- Files ---
export type FileType = 'image' | 'video' | 'pdf' | 'excel' | 'document' | 'other';

export interface FileMetadata {
  width?: number;
  height?: number;
  duration?: number;
  pages?: number;
  sheets?: string[];
}

export interface FileRecord {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  fileType: FileType;
  url: string;
  downloadUrl: string;
  thumbnailUrl?: string;
  metadata: FileMetadata;
  uploadedBy: string;
  documentId?: string;
  projectId?: string;
  createdAt: string;
}

// --- Maintenance ---
export type MaintenanceStatus = 'open' | 'in-progress' | 'done' | 'cancelled';

export interface MaintenanceComment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
}

export interface Maintenance {
  id: string;
  title: string;
  content: string;
  projectId: string;
  createdBy: string;
  assignedTo?: string;
  reviewers: string[];
  status: MaintenanceStatus;
  tags: string[];
  attachedFiles: string[];
  comments: MaintenanceComment[];
  createdAt: string;
  updatedAt: string;
}

// --- Issues ---
export type IssueStatus = 'open' | 'in-progress' | 'resolved' | 'closed';
export type IssueReviewStatus = 'pending' | 'approved' | 'changes-requested';

export interface IssueComment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
}

export interface Issue {
  id: string;
  title: string;
  description?: string;
  projectId: string;
  createdBy: string;
  assignedTo?: string;
  reviewedBy?: string;
  reviewStatus?: IssueReviewStatus;
  reviewNote?: string;
  status: IssueStatus;
  priority: TaskPriority;
  tags: string[];
  comments: IssueComment[];
  createdAt: string;
  updatedAt: string;
}

// --- API helpers ---
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface ApiError {
  error: string;
}
