import { useCallback, useEffect, useRef, useState } from 'react';
import * as Y from 'yjs';
import {
  computeThreeWayDiff,
  extractDocJsonSnapshot,
  resolveSnapshot,
  type ConflictDiffResult,
  type ConflictResolutionChoice,
} from './conflicts';
import {
  clearOfflineBaseSnapshot,
  listVersionSnapshots,
  loadOfflineBaseSnapshot,
  saveOfflineBaseSnapshot,
  saveVersionSnapshot,
  type VersionHistorySnapshot,
} from './offlineStorage';
import type { UseCollaborationReturn } from './useCollaboration';

export interface PendingConflictState {
  diff: ConflictDiffResult;
  remoteUpdate: Uint8Array;
}

export function useOfflineSync(params: {
  projectId: string;
  userId: string;
  isOnline: boolean;
  collab: UseCollaborationReturn;
  onToast: (message: string) => void;
}) {
  const { projectId, userId, isOnline, collab, onToast } = params;

  const [pendingConflict, setPendingConflict] =
    useState<PendingConflictState | null>(null);
  const [isCheckingReconnect, setIsCheckingReconnect] = useState(false);
  const [versionSnapshots, setVersionSnapshots] = useState<
    VersionHistorySnapshot[]
  >([]);

  const wasOnlineRef = useRef(isOnline);

  useEffect(() => {
    let active = true;
    void listVersionSnapshots(projectId).then((items) => {
      if (active) setVersionSnapshots(items);
    });
    return () => {
      active = false;
    };
  }, [projectId]);

  useEffect(() => {
    const prevOnline = wasOnlineRef.current;
    wasOnlineRef.current = isOnline;

    if (prevOnline === isOnline) return;

    if (!isOnline) {
      // Going offline: save base snapshot first, then disconnect live provider
      const doc = collab.document;
      if (doc) {
        void saveOfflineBaseSnapshot({
          userId,
          projectId,
          binaryUpdate: Y.encodeStateAsUpdate(doc),
          jsonState: extractDocJsonSnapshot(doc),
        });
      }
      collab.disconnect();
      return;
    }

    // Coming back online: fetch remote state into a SEPARATE temporary Y.Doc first
    let cancelled = false;
    async function runReconnectCheck() {
      const doc = collab.document;
      if (!doc) {
        collab.connect();
        return;
      }

      const baseRecord = await loadOfflineBaseSnapshot(userId, projectId);
      if (!baseRecord) {
        collab.connect();
        return;
      }

      setIsCheckingReconnect(true);
      try {
        const { remoteUpdate, remoteJson, teammateNames } =
          await collab.fetchRemoteSnapshot();
        if (cancelled) return;

        const localJson = extractDocJsonSnapshot(doc);
        const diff = computeThreeWayDiff(
          baseRecord.jsonState,
          localJson,
          remoteJson,
          teammateNames[0] ?? 'Teammate',
        );

        if (diff.conflicts.length === 0) {
          const resolved = resolveSnapshot(diff, {});
          collab.applyConflictResolution(resolved, remoteUpdate);
          await clearOfflineBaseSnapshot(userId, projectId);
          if (!cancelled) {
            onToast('Synced, no conflicts');
          }
        } else {
          setPendingConflict({ diff, remoteUpdate });
        }
      } catch {
        // If remote server is unreachable, connect live provider so it can retry
        if (!cancelled) {
          collab.connect();
        }
      } finally {
        if (!cancelled) {
          setIsCheckingReconnect(false);
        }
      }
    }

    void runReconnectCheck();
    return () => {
      cancelled = true;
    };
  }, [isOnline, projectId, userId, collab, onToast]);

  const applyResolution = useCallback(
    async (choices: Record<string, ConflictResolutionChoice>) => {
      if (!pendingConflict || !collab.document) return;
      const doc = collab.document;

      await saveVersionSnapshot({
        userId,
        projectId,
        label: 'Before merge',
        binaryUpdate: Y.encodeStateAsUpdate(doc),
        jsonState: extractDocJsonSnapshot(doc),
      });

      const resolved = resolveSnapshot(pendingConflict.diff, choices);
      collab.applyConflictResolution(resolved, pendingConflict.remoteUpdate);

      await saveVersionSnapshot({
        userId,
        projectId,
        label: 'After merge',
        binaryUpdate: Y.encodeStateAsUpdate(doc),
        jsonState: resolved,
      });

      await clearOfflineBaseSnapshot(userId, projectId);
      const updatedHistory = await listVersionSnapshots(projectId);
      setVersionSnapshots(updatedHistory);
      setPendingConflict(null);
      onToast('Conflicts resolved & synced');
    },
    [pendingConflict, collab, userId, projectId, onToast],
  );

  const dismissConflictToStayOffline = useCallback(() => {
    setPendingConflict(null);
  }, []);

  return {
    pendingConflict,
    isCheckingReconnect,
    versionSnapshots,
    applyResolution,
    dismissConflictToStayOffline,
  };
}
