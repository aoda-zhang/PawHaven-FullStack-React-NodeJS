import { useZodResolver } from '@pawhaven/frontend-core';
import { CredentialsSchema, type CredentialsDto } from '@pawhaven/shared/types';
import { Button } from '@pawhaven/ui';
import { FormInput } from '@pawhaven/ui/form';
import { useQueryClient } from '@tanstack/react-query';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { AuthLayout } from '../AuthLayout';

import { routePaths, routeSearchParams } from '@/app/router/routePaths';
import { useLogin } from '@/shared/features/auth/api';
import { bootstrapQueryKeys } from '@/shared/widgets/bootstrap/bootstrap.queryKeys';

export const Login = () => {
  const resolver = useZodResolver(CredentialsSchema);
  const formProps = useForm<CredentialsDto>({ resolver });
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const loginMutation = useLogin();

  const from = searchParams.get(routeSearchParams.redirect) ?? routePaths.home;
  const isPending = loginMutation.isPending;

  return (
    <AuthLayout>
      <div className="w-full">
        <h1 className="text-text text-2xl font-semibold tracking-tight sm:text-3xl">
          {t('auth.login')}
        </h1>
        <p className="text-text-secondary mt-1 text-sm leading-6">
          {t('auth.login_subtitle')}
        </p>

        <FormProvider {...formProps}>
          <form
            className="mt-5 space-y-3"
            noValidate
            onSubmit={formProps.handleSubmit((data) => {
              loginMutation.mutate(
                {
                  email: data.email,
                  password: data.password,
                },
                {
                  onSuccess: () => {
                    queryClient.removeQueries({
                      queryKey: bootstrapQueryKeys.all(),
                    });
                    navigate(from, { replace: true });
                  },
                },
              );
            })}
          >
            <FormInput
              variant="standard"
              label={t('auth.email')}
              name="email"
              type="email"
              required
              placeholder={t('auth.email')}
              autoComplete="email"
            />
            <FormInput
              type="password"
              variant="standard"
              label={t('auth.password')}
              name="password"
              required
              placeholder={t('auth.password')}
              autoComplete="current-password"
            />
            <Button
              loading={isPending}
              disabled={isPending}
              type="submit"
              className="mt-4 w-full font-semibold"
              data-testid="auth-submit-button"
            >
              {t('auth.login')}
            </Button>
          </form>
        </FormProvider>

        <div className="text-text-secondary mt-4 text-center text-sm">
          <span>{t('auth.no_account')} </span>
          <Button
            type="button"
            variant="link"
            className="font-semibold"
            onClick={() => {
              navigate(routePaths.register);
            }}
          >
            {t('auth.register_now')}
          </Button>
        </div>
      </div>
    </AuthLayout>
  );
};
