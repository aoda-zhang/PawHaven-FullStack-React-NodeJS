import { useQueryClient } from '@tanstack/react-query';

import { routePaths } from './routePaths';

import { homeQueryKeys } from '@/pages/home/api/home.queryKeys';
import { ReportAnimal } from '@/pages/report-animal';
import { rescueCasesQueryKeys } from '@/pages/rescue-cases/api/rescueCases.queryKeys';

const ReportAnimalRoute = () => {
  const queryClient = useQueryClient();

  const handleReportCreated = () => {
    void queryClient.invalidateQueries({
      queryKey: rescueCasesQueryKeys.all(),
    });
    void queryClient.invalidateQueries({
      queryKey: homeQueryKeys.all(),
    });
  };

  return <ReportAnimal onReportCreated={handleReportCreated} />;
};

export const reportAnimalRoute = {
  path: routePaths.reportAnimal,
  Component: ReportAnimalRoute,
};
