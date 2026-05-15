import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { projectsApi } from '../../api/projects';
import type { Project } from '../../types';

interface ProjectState {
  items: Project[];
  current: Project | null;
  loading: boolean;
  error: string | null;
}

const initialState: ProjectState = { items: [], current: null, loading: false, error: null };

export const fetchProjects = createAsyncThunk('projects/list', async (_, { rejectWithValue }) => {
  try {
    return await projectsApi.list();
  } catch (e: any) {
    return rejectWithValue(e.response?.data?.message ?? 'Failed to fetch projects');
  }
});

export const fetchProject = createAsyncThunk('projects/get', async (id: string, { rejectWithValue }) => {
  try {
    return await projectsApi.get(id);
  } catch (e: any) {
    return rejectWithValue(e.response?.data?.message ?? 'Failed to fetch project');
  }
});

export const createProject = createAsyncThunk(
  'projects/create',
  async (payload: Parameters<typeof projectsApi.create>[0], { rejectWithValue }) => {
    try {
      return await projectsApi.create(payload);
    } catch (e: any) {
      return rejectWithValue(e.response?.data?.message ?? 'Failed to create project');
    }
  }
);

const projectSlice = createSlice({
  name: 'projects',
  initialState,
  reducers: {
    setCurrent(state, action: PayloadAction<Project | null>) {
      state.current = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjects.pending, (s) => { s.loading = true; s.error = null; })
      .addCase(fetchProjects.fulfilled, (s, a) => { s.loading = false; s.items = a.payload; })
      .addCase(fetchProjects.rejected, (s, a) => { s.loading = false; s.error = a.payload as string; })
      .addCase(fetchProject.fulfilled, (s, a) => { s.current = a.payload; })
      .addCase(createProject.fulfilled, (s, a) => { s.items.unshift(a.payload); });
  },
});

export const { setCurrent } = projectSlice.actions;
export default projectSlice.reducer;
