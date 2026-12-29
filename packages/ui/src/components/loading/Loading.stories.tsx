import type { Meta, StoryObj } from '@storybook/react-vite';

import { Loading } from './Loading';

const meta = {
  title: 'Components/Loading',
  component: Loading,
  tags: ['autodocs'],
} satisfies Meta<typeof Loading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const GlobalLoading: Story = {
  name: 'Global',
  args: {
    type: 'global',
  },
};

export const LocalLoading: Story = {
  name: 'Local',
  args: {
    type: 'local',
    className: 'size-8',
  },
};
