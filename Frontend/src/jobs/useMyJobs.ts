import { useContext } from 'react';
import { MyJobsContext } from './MyJobsContext';

export function useMyJobs() {
  const value = useContext(MyJobsContext);
  if (!value) throw new Error('useMyJobs must be used inside <MyJobsProvider>');
  return value;
}
