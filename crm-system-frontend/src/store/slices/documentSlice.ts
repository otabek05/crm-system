import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { documentsApi } from '../../api/documents';
import type { Document } from '../../types';

interface DocumentState {
  items: Document[];
  current: Document | null;
  loading: boolean;
  error: string | null;
}

const initialState: DocumentState = { items: [], current: null, loading: false, error: null };

export const fetchDocuments = createAsyncThunk(
  'documents/list',
  async (projectId: string, { rejectWithValue }) => {
    try {
      return await documentsApi.list(projectId);
    } catch (e: any) {
      return rejectWithValue(e.response?.data?.message ?? 'Failed to fetch documents');
    }
  }
);

export const fetchDocument = createAsyncThunk(
  'documents/get',
  async (id: string, { rejectWithValue }) => {
    try {
      return await documentsApi.get(id);
    } catch (e: any) {
      return rejectWithValue(e.response?.data?.message ?? 'Failed to fetch document');
    }
  }
);

export const createDocument = createAsyncThunk(
  'documents/create',
  async (payload: Parameters<typeof documentsApi.create>[0], { rejectWithValue }) => {
    try {
      return await documentsApi.create(payload);
    } catch (e: any) {
      return rejectWithValue(e.response?.data?.message ?? 'Failed to create document');
    }
  }
);

export const updateDocument = createAsyncThunk(
  'documents/update',
  async ({ id, ...payload }: { id: string } & Parameters<typeof documentsApi.update>[1], { rejectWithValue }) => {
    try {
      return await documentsApi.update(id, payload);
    } catch (e: any) {
      return rejectWithValue(e.response?.data?.message ?? 'Failed to update document');
    }
  }
);

const documentSlice = createSlice({
  name: 'documents',
  initialState,
  reducers: {
    setCurrent(state, action: PayloadAction<Document | null>) {
      state.current = action.payload;
    },
    clearDocuments(state) {
      state.items = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDocuments.pending, (s) => { s.loading = true; s.error = null; })
      .addCase(fetchDocuments.fulfilled, (s, a) => { s.loading = false; s.items = a.payload; })
      .addCase(fetchDocuments.rejected, (s, a) => { s.loading = false; s.error = a.payload as string; })
      .addCase(fetchDocument.fulfilled, (s, a) => { s.current = a.payload; })
      .addCase(createDocument.fulfilled, (s, a) => { s.items.unshift(a.payload); })
      .addCase(updateDocument.fulfilled, (s, a) => {
        s.current = a.payload;
        const idx = s.items.findIndex((d) => d.id === a.payload.id);
        if (idx >= 0) s.items[idx] = a.payload;
      });
  },
});

export const { setCurrent, clearDocuments } = documentSlice.actions;
export default documentSlice.reducer;
