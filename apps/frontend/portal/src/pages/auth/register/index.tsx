import { useZodResolver } from '@pawhaven/frontend-core';
import { CredentialsSchema, type CredentialsDto } from '@pawhaven/shared/types';
import { Button } from '@pawhaven/ui';
import { FormInput } from '@pawhaven/ui/form';
import { useQueryClient } from '@tanstack/react-query';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { AuthLayout } from '../AuthLayout';

import { routePaths } from '@/app/router/routePaths';
import { useRegister } from '@/shared/features/auth/api';
import { bootstrapQueryKeys } from '@/shared/widgets/bootstrap/bootstrap.queryKeys';

export const Register = () => {
  const resolver = useZodResolver(CredentialsSchema);
  const formProps = useForm<CredentialsDto>({ resolver });
  const navigate = useNavigate();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const registerMutation = useRegister();
  const isPending = registerMutation.isPending;

  return (
    <AuthLayout>
      <div className="w-full">
        <h1 className="text-text text-2xl font-semibold tracking-tight sm:text-3xl">
          {t('auth.signup')}
        </h1>
        <p className="text-text-secondary mt-1 text-sm leading-6">
          {t('auth.register_subtitle')}
        </p>

        <FormProvider {...formProps}>
          <form
            className="mt-5 space-y-3"
            noValidate
            onSubmit={formProps.handleSubmit((data) => {
              registerMutation.mutate(
                {
                  email: data.email,
                  password: data.password,
                },
                {
                  onSuccess: () => {
                    queryClient.removeQueries({
                      queryKey: bootstrapQueryKeys.all(),
                    });
                    navigate(routePaths.home, { replace: true });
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
              autoComplete="new-password"
            />
            <Button
              loading={isPending}
              disabled={isPending}
              type="submit"
              className="mt-4 w-full font-semibold"
              data-testid="auth-submit-button"
            >
              {t('auth.signup')}
            </Button>
          </form>
        </FormProvider>

        <div className="text-text-secondary mt-4 text-center text-sm">
          <span>{t('auth.with_account')} </span>
          <Button
            type="button"
            variant="link"
            className="font-semibold"
            onClick={() => {
              navigate(routePaths.login);
            }}
          >
            {t('auth.login_now')}
          </Button>
        </div>
      </div>
    </AuthLayout>
  );
};
