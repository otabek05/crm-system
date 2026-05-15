import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { tasksApi } from '../../api/tasks';
import type { Task, TaskStatus } from '../../types';

interface TaskState {
  items: Task[];
  current: Task | null;
  loading: boolean;
  error: string | null;
}

const initialState: TaskState = { items: [], current: null, loading: false, error: null };

export const fetchTasks = createAsyncThunk(
  'tasks/list',
  async ({ projectId, status }: { projectId: string; status?: TaskStatus }, { rejectWithValue }) => {
    try {
      return await tasksApi.list(projectId, { status });
    } catch (e: any) {
      return rejectWithValue(e.response?.data?.message ?? 'Failed to fetch tasks');
    }
  }
);

export const createTask = createAsyncThunk(
  'tasks/create',
  async (payload: Parameters<typeof tasksApi.create>[0], { rejectWithValue }) => {
    try {
      return await tasksApi.create(payload);
    } catch (e: any) {
      return rejectWithValue(e.response?.data?.message ?? 'Failed to create task');
    }
  }
);

export const updateTask = createAsyncThunk(
  'tasks/update',
  async ({ id, ...payload }: { id: string } & Parameters<typeof tasksApi.update>[1], { rejectWithValue }) => {
    try {
      return await tasksApi.update(id, payload);
    } catch (e: any) {
      return rejectWithValue(e.response?.data?.message ?? 'Failed to update task');
    }
  }
);

const taskSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    setCurrent(state, action: PayloadAction<Task | null>) {
      state.current = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTasks.pending, (s) => { s.loading = true; s.error = null; })
      .addCase(fetchTasks.fulfilled, (s, a) => { s.loading = false; s.items = a.payload; })
      .addCase(fetchTasks.rejected, (s, a) => { s.loading = false; s.error = a.payload as string; })
      .addCase(createTask.fulfilled, (s, a) => { s.items.unshift(a.payload); })
      .addCase(updateTask.fulfilled, (s, a) => {
        const idx = s.items.findIndex((t) => t.id === a.payload.id);
        if (idx >= 0) s.items[idx] = a.payload;
        if (s.current?.id === a.payload.id) s.current = a.payload;
      });
  },
});

export const { setCurrent } = taskSlice.actions;
export default taskSlice.reducer;
