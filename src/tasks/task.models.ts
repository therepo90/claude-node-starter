export interface Task {
  id: string;
  title: string;
  createdAt: string;
  finishedAt: string | null;
}

export interface TaskStore {
  create(title: string): Promise<Task>;
  list(): Promise<Task[]>;
  /** Finishing a finished task changes nothing. Null when there is no such task. */
  finish(id: string): Promise<Task | null>;
}

/** Work done after the answer was sent. */
export interface TaskQueue {
  /** At most one job per task, however often it is called. */
  taskFinished(taskId: string): Promise<void>;
}
