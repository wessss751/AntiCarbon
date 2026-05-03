import { useEffect, useMemo, useState } from 'react';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Activity, Cpu, Download, Plus, Radio, Settings2 } from 'lucide-react';

import { createDevice, getDeviceStatus, listDevices, updateDevice } from '../api/devices';
import { createMeasurement, exportMeasurementsCsv, getLatestMeasurements, listMeasurements } from '../api/measurements';
import { createSensor, listSensors, updateSensor } from '../api/sensors';
import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { Skeleton } from '../components/ui/Skeleton';
import { Toggle } from '../components/ui/Toggle';
import { useToast } from '../components/ui/Toast';
import { useSiteContext } from '../hooks/useSiteContext';
import type { DeviceRead, DeviceStatus, MeasurementRead, SensorRead, SensorType } from '../types';
import { DEVICE_STATUS_LABELS, SENSOR_LABELS, SENSOR_UNITS } from '../utils/constants';
import { formatDate, formatNumber, formatSensorValue, formatTimeAgo } from '../utils/formatters';

type DeviceDraft = {
  site_id: string;
  device_name: string;
  mac_address: string;
  status: DeviceStatus;
};

type SensorDraft = {
  device_id: string;
  sensor_type: SensorType;
  unit: string;
  min_range: string;
  max_range: string;
  is_active: boolean;
};

type MeasurementDraft = {
  sensor_id: string;
  value: string;
  measured_at: string;
};

const emptyDeviceDraft: DeviceDraft = {
  site_id: '',
  device_name: '',
  mac_address: '',
  status: 'offline',
};

const emptySensorDraft: SensorDraft = {
  device_id: '',
  sensor_type: 'CO2',
  unit: SENSOR_UNITS.CO2,
  min_range: '',
  max_range: '',
  is_active: true,
};

const emptyMeasurementDraft: MeasurementDraft = {
  sensor_id: '',
  value: '',
  measured_at: '',
};

function badgeToneForDeviceStatus(status?: DeviceStatus | null): 'neutral' | 'success' | 'warning' {
  if (status === 'online') {
    return 'success';
  }

  if (status === 'maintenance') {
    return 'warning';
  }

  return 'neutral';
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function parseRequiredNumber(value: string): number | null {
  if (!value.trim()) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function AssetManagement() {
  const { pushToast } = useToast();
  const { selectedSite, selectedSiteId, sites } = useSiteContext();
  const [selectedDeviceId, setSelectedDeviceId] = useState<number | null>(null);
  const [selectedSensorId, setSelectedSensorId] = useState<number | null>(null);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [sensorModalOpen, setSensorModalOpen] = useState(false);
  const [measurementModalOpen, setMeasurementModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<DeviceRead | null>(null);
  const [editingSensor, setEditingSensor] = useState<SensorRead | null>(null);
  const [deviceDraft, setDeviceDraft] = useState<DeviceDraft>(emptyDeviceDraft);
  const [sensorDraft, setSensorDraft] = useState<SensorDraft>(emptySensorDraft);
  const [measurementDraft, setMeasurementDraft] = useState<MeasurementDraft>(emptyMeasurementDraft);

  const devicesQuery = useQuery({
    queryKey: ['assets', 'devices'],
    queryFn: () => listDevices(),
  });

  const allDevices = devicesQuery.data ?? [];
  const siteDevices = useMemo(
    () => allDevices.filter((device) => (selectedSiteId ? device.site_id === selectedSiteId : false)),
    [allDevices, selectedSiteId],
  );

  useEffect(() => {
    if (!siteDevices.length) {
      setSelectedDeviceId(null);
      return;
    }

    if (!selectedDeviceId || !siteDevices.some((device) => device.id === selectedDeviceId)) {
      setSelectedDeviceId(siteDevices[0].id);
    }
  }, [selectedDeviceId, siteDevices]);

  const selectedDevice = siteDevices.find((device) => device.id === selectedDeviceId) ?? null;

  const sensorsQuery = useQuery({
    queryKey: ['assets', 'sensors', selectedDeviceId],
    enabled: Boolean(selectedDeviceId),
    queryFn: () => listSensors({ device_id: selectedDeviceId ?? undefined }),
  });

  const sensors = sensorsQuery.data ?? [];

  useEffect(() => {
    if (!sensors.length) {
      setSelectedSensorId(null);
      return;
    }

    if (!selectedSensorId || !sensors.some((sensor) => sensor.id === selectedSensorId)) {
      setSelectedSensorId(sensors[0].id);
    }
  }, [selectedSensorId, sensors]);

  const selectedSensor = sensors.find((sensor) => sensor.id === selectedSensorId) ?? null;

  const latestMeasurementsQuery = useQuery({
    queryKey: ['assets', 'latest-measurements', selectedDeviceId],
    enabled: Boolean(selectedDeviceId),
    queryFn: () => getLatestMeasurements(selectedDeviceId ?? 0),
  });

  const recentMeasurementsQuery = useQuery({
    queryKey: ['assets', 'recent-measurements', selectedSensorId],
    enabled: Boolean(selectedSensorId),
    queryFn: () => listMeasurements({ sensor_id: selectedSensorId ?? undefined, limit: 25 }),
  });

  const selectedDeviceStatusQuery = useQuery({
    queryKey: ['assets', 'device-status', selectedDeviceId],
    enabled: Boolean(selectedDeviceId),
    queryFn: () => getDeviceStatus(selectedDeviceId ?? 0),
    refetchInterval: 30_000,
  });

  const latestMeasurementBySensorId = useMemo(
    () => new Map((latestMeasurementsQuery.data ?? []).map((measurement) => [measurement.sensor_id, measurement])),
    [latestMeasurementsQuery.data],
  );

  const deviceOptions = allDevices.map((device) => {
    const siteName = sites.find((site) => site.id === device.site_id)?.name ?? `Site #${device.site_id}`;
    return {
      label: `${device.device_name} (${siteName})`,
      value: device.id,
    };
  });

  const siteOptions = sites.map((site) => ({
    label: site.name,
    value: site.id,
  }));

  const sensorOptions = sensors.map((sensor) => ({
    label: `${SENSOR_LABELS[sensor.sensor_type]} (#${sensor.id})`,
    value: sensor.id,
  }));

  const createDeviceMutation = useMutation({
    mutationFn: (payload: { site_id: number; device_name: string; mac_address: string }) => createDevice(payload),
    onSuccess: (device) => {
      devicesQuery.refetch();
      setSelectedDeviceId(device.id);
      setDeviceModalOpen(false);
      setEditingDevice(null);
      setDeviceDraft(emptyDeviceDraft);
      pushToast({ title: 'Device created', description: 'The device is now attached to the selected site.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to create device', description: 'Please review the device details and retry.', tone: 'critical' });
    },
  });

  const updateDeviceMutation = useMutation({
    mutationFn: (payload: { device_id: number; site_id: number; device_name: string; mac_address: string; status: DeviceStatus }) =>
      updateDevice(payload.device_id, {
        site_id: payload.site_id,
        device_name: payload.device_name,
        mac_address: payload.mac_address,
        status: payload.status,
      }),
    onSuccess: () => {
      devicesQuery.refetch();
      setDeviceModalOpen(false);
      setEditingDevice(null);
      pushToast({ title: 'Device updated', description: 'The device metadata has been saved.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to update device', description: 'Please retry the device change.', tone: 'critical' });
    },
  });

  const createSensorMutation = useMutation({
    mutationFn: (payload: { device_id: number; sensor_type: SensorType; unit: string; min_range: number; max_range: number; is_active: boolean }) =>
      createSensor(payload),
    onSuccess: (sensor) => {
      sensorsQuery.refetch();
      latestMeasurementsQuery.refetch();
      setSelectedSensorId(sensor.id);
      setSensorModalOpen(false);
      setEditingSensor(null);
      setSensorDraft(emptySensorDraft);
      pushToast({ title: 'Sensor created', description: 'The sensor is ready to receive measurements.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to create sensor', description: 'Please review the sensor configuration and retry.', tone: 'critical' });
    },
  });

  const updateSensorMutation = useMutation({
    mutationFn: (payload: { sensor_id: number; device_id: number; sensor_type: SensorType; unit: string; min_range: number; max_range: number; is_active: boolean }) =>
      updateSensor(payload.sensor_id, {
        device_id: payload.device_id,
        sensor_type: payload.sensor_type,
        unit: payload.unit,
        min_range: payload.min_range,
        max_range: payload.max_range,
        is_active: payload.is_active,
      }),
    onSuccess: () => {
      sensorsQuery.refetch();
      latestMeasurementsQuery.refetch();
      setSensorModalOpen(false);
      setEditingSensor(null);
      pushToast({ title: 'Sensor updated', description: 'The sensor settings are now live.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to update sensor', description: 'Please retry the sensor change.', tone: 'critical' });
    },
  });

  const createMeasurementMutation = useMutation({
    mutationFn: (payload: { sensor_id: number; value: number; measured_at?: string }) => createMeasurement(payload),
    onSuccess: () => {
      latestMeasurementsQuery.refetch();
      recentMeasurementsQuery.refetch();
      setMeasurementModalOpen(false);
      setMeasurementDraft(emptyMeasurementDraft);
      pushToast({ title: 'Measurement logged', description: 'The reading is now part of the backend history.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to log measurement', description: 'Please review the value and retry.', tone: 'critical' });
    },
  });

  const openCreateDevice = () => {
    setEditingDevice(null);
    setDeviceDraft({
      site_id: selectedSiteId ? String(selectedSiteId) : '',
      device_name: '',
      mac_address: '',
      status: 'offline',
    });
    setDeviceModalOpen(true);
  };

  const openEditDevice = (device: DeviceRead) => {
    setEditingDevice(device);
    setDeviceDraft({
      site_id: String(device.site_id),
      device_name: device.device_name,
      mac_address: device.mac_address,
      status: device.status,
    });
    setDeviceModalOpen(true);
  };

  const openCreateSensor = () => {
    setEditingSensor(null);
    setSensorDraft({
      device_id: selectedDeviceId ? String(selectedDeviceId) : '',
      sensor_type: 'CO2',
      unit: SENSOR_UNITS.CO2,
      min_range: '',
      max_range: '',
      is_active: true,
    });
    setSensorModalOpen(true);
  };

  const openEditSensor = (sensor: SensorRead) => {
    setEditingSensor(sensor);
    setSensorDraft({
      device_id: String(sensor.device_id),
      sensor_type: sensor.sensor_type,
      unit: sensor.unit,
      min_range: String(sensor.min_range),
      max_range: String(sensor.max_range),
      is_active: sensor.is_active,
    });
    setSensorModalOpen(true);
  };

  const openMeasurementModal = () => {
    setMeasurementDraft({
      sensor_id: selectedSensorId ? String(selectedSensorId) : '',
      value: '',
      measured_at: '',
    });
    setMeasurementModalOpen(true);
  };

  const handleSaveDevice = () => {
    const siteId = parseRequiredNumber(deviceDraft.site_id);
    if (!siteId || !deviceDraft.device_name.trim() || !deviceDraft.mac_address.trim()) {
      pushToast({ title: 'Incomplete device form', description: 'Site, name, and MAC address are required.', tone: 'warning' });
      return;
    }

    if (editingDevice) {
      updateDeviceMutation.mutate({
        device_id: editingDevice.id,
        site_id: siteId,
        device_name: deviceDraft.device_name.trim(),
        mac_address: deviceDraft.mac_address.trim(),
        status: deviceDraft.status,
      });
      return;
    }

    createDeviceMutation.mutate({
      site_id: siteId,
      device_name: deviceDraft.device_name.trim(),
      mac_address: deviceDraft.mac_address.trim(),
    });
  };

  const handleSaveSensor = () => {
    const deviceId = parseRequiredNumber(sensorDraft.device_id);
    const minRange = parseRequiredNumber(sensorDraft.min_range);
    const maxRange = parseRequiredNumber(sensorDraft.max_range);

    if (!deviceId || minRange === null || maxRange === null || !sensorDraft.unit.trim()) {
      pushToast({ title: 'Incomplete sensor form', description: 'Device, unit, and both range values are required.', tone: 'warning' });
      return;
    }

    if (minRange >= maxRange) {
      pushToast({ title: 'Invalid sensor range', description: 'Maximum range must be higher than minimum range.', tone: 'warning' });
      return;
    }

    const payload = {
      device_id: deviceId,
      sensor_type: sensorDraft.sensor_type,
      unit: sensorDraft.unit.trim(),
      min_range: minRange,
      max_range: maxRange,
      is_active: sensorDraft.is_active,
    };

    if (editingSensor) {
      updateSensorMutation.mutate({ sensor_id: editingSensor.id, ...payload });
      return;
    }

    createSensorMutation.mutate(payload);
  };

  const handleCreateMeasurement = () => {
    const sensorId = parseRequiredNumber(measurementDraft.sensor_id);
    const value = parseRequiredNumber(measurementDraft.value);

    if (!sensorId || value === null) {
      pushToast({ title: 'Incomplete measurement form', description: 'Sensor and value are required to log a reading.', tone: 'warning' });
      return;
    }

    createMeasurementMutation.mutate({
      sensor_id: sensorId,
      value,
      measured_at: measurementDraft.measured_at ? new Date(measurementDraft.measured_at).toISOString() : undefined,
    });
  };

  const handleExportMeasurements = async () => {
    if (!selectedSensorId) {
      pushToast({ title: 'No sensor selected', description: 'Choose a sensor before exporting measurements.', tone: 'warning' });
      return;
    }

    try {
      const response = await exportMeasurementsCsv({ sensor_id: selectedSensorId });
      downloadBlob(response.blob, response.filename);
      pushToast({ title: 'Export ready', description: response.filename, tone: 'success' });
    } catch (error) {
      pushToast({
        title: 'Unable to export measurements',
        description: error instanceof Error ? error.message : 'The backend could not prepare the CSV file.',
        tone: 'critical',
      });
    }
  };

  if (devicesQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-[260px] w-full" />
        <Skeleton className="h-[260px] w-full" />
        <Skeleton className="h-[260px] w-full" />
      </div>
    );
  }

  if (devicesQuery.isError) {
    return <EmptyState title="Assets unavailable" description="The backend could not load devices for the current session." tone="error" />;
  }

  if (!selectedSiteId || !selectedSite) {
    return <EmptyState title="No site selected" description="Create or choose a site first, then return here to attach devices and sensors." />;
  }

  const recentMeasurements = recentMeasurementsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assets"
        description={`Manage devices, sensors, and manual measurement tooling for ${selectedSite.name}.`}
        meta={
          <>
            <Badge tone="info">{siteDevices.length} devices</Badge>
            <Badge tone={selectedDeviceStatusQuery.data?.status === 'online' ? 'success' : 'warning'}>
              {selectedDeviceStatusQuery.data ? DEVICE_STATUS_LABELS[selectedDeviceStatusQuery.data.status] : 'No device selected'}
            </Badge>
          </>
        }
        action={
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" leadingIcon={<Cpu className="h-4 w-4" />} onClick={openCreateDevice}>
              Add Device
            </Button>
            <Button variant="secondary" leadingIcon={<Radio className="h-4 w-4" />} onClick={openCreateSensor} disabled={!siteDevices.length}>
              Add Sensor
            </Button>
            <Button leadingIcon={<Plus className="h-4 w-4" />} onClick={openMeasurementModal} disabled={!selectedSensorId}>
              Log Measurement
            </Button>
          </div>
        }
      />

      <Card title="Devices" eyebrow="Site hardware">
        {siteDevices.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-xs uppercase tracking-[0.18em] text-text-muted">
                  <th className="px-4 py-3">Device</th>
                  <th className="px-4 py-3">MAC Address</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Seen</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {siteDevices.map((device) => {
                  const isSelected = device.id === selectedDeviceId;
                  return (
                    <tr key={device.id} className="border-b border-border">
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-primary/20 bg-primary/12 text-primary">
                            <Cpu className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium text-text-primary">{device.device_name}</p>
                              {isSelected ? <Badge tone="success">Selected</Badge> : null}
                            </div>
                            <p className="mt-1 text-xs text-text-muted">Device #{device.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 font-data text-sm text-text-secondary">{device.mac_address}</td>
                      <td className="px-4 py-4">
                        <Badge tone={badgeToneForDeviceStatus(device.status)}>{DEVICE_STATUS_LABELS[device.status]}</Badge>
                      </td>
                      <td className="px-4 py-4 text-sm text-text-secondary">{device.last_seen ? formatTimeAgo(device.last_seen) : 'Never seen'}</td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {!isSelected ? (
                            <Button size="sm" variant="secondary" onClick={() => setSelectedDeviceId(device.id)}>
                              Inspect
                            </Button>
                          ) : null}
                          <Button size="icon" variant="ghost" onClick={() => openEditDevice(device)}>
                            <Settings2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No devices on this site"
            description="Attach the first ESP32 or telemetry controller to begin streaming live environmental data."
            action={
              <Button leadingIcon={<Plus className="h-4 w-4" />} onClick={openCreateDevice}>
                Create first device
              </Button>
            }
          />
        )}
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Card title="Sensors" eyebrow={selectedDevice ? `${selectedDevice.device_name}` : 'Select a device'}>
          {selectedDevice ? (
            sensors.length ? (
              <div className="overflow-x-auto">
                <table className="min-w-full border-separate border-spacing-0">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-[0.18em] text-text-muted">
                      <th className="px-4 py-3">Sensor</th>
                      <th className="px-4 py-3">Range</th>
                      <th className="px-4 py-3">Latest</th>
                      <th className="px-4 py-3">Active</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sensors.map((sensor) => {
                      const latestMeasurement = latestMeasurementBySensorId.get(sensor.id) ?? null;
                      const isSelected = sensor.id === selectedSensorId;
                      return (
                        <tr key={sensor.id} className="border-b border-border">
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium text-text-primary">{SENSOR_LABELS[sensor.sensor_type]}</p>
                              {isSelected ? <Badge tone="success">Selected</Badge> : null}
                            </div>
                            <p className="mt-1 text-xs text-text-muted">
                              {sensor.unit} | Sensor #{sensor.id}
                            </p>
                          </td>
                          <td className="px-4 py-4 font-data text-sm text-text-secondary">
                            {formatNumber(sensor.min_range, 1)} to {formatNumber(sensor.max_range, 1)} {sensor.unit}
                          </td>
                          <td className="px-4 py-4 text-sm text-text-secondary">
                            {latestMeasurement ? formatSensorValue(sensor.sensor_type, latestMeasurement.value, sensor.unit) : 'No readings yet'}
                          </td>
                          <td className="px-4 py-4">
                            <Toggle
                              checked={sensor.is_active}
                              onCheckedChange={(checked) =>
                                updateSensorMutation.mutate({
                                  sensor_id: sensor.id,
                                  device_id: sensor.device_id,
                                  sensor_type: sensor.sensor_type,
                                  unit: sensor.unit,
                                  min_range: sensor.min_range,
                                  max_range: sensor.max_range,
                                  is_active: checked,
                                })
                              }
                            />
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center justify-end gap-2">
                              {!isSelected ? (
                                <Button size="sm" variant="secondary" onClick={() => setSelectedSensorId(sensor.id)}>
                                  Inspect
                                </Button>
                              ) : null}
                              <Button size="icon" variant="ghost" onClick={() => openEditSensor(sensor)}>
                                <Settings2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No sensors attached"
                description="Create the first CO2, temperature, or humidity sensor for this device."
                action={
                  <Button leadingIcon={<Plus className="h-4 w-4" />} onClick={openCreateSensor}>
                    Add first sensor
                  </Button>
                }
              />
            )
          ) : (
            <EmptyState title="No device selected" description="Pick a device above to manage its attached sensors." />
          )}
        </Card>

        <Card title="Selected Device Status" eyebrow={selectedDevice ? selectedDevice.device_name : 'No device'}>
          {selectedDevice ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-page/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="label-muted">Connection state</p>
                    <p className="mt-2 text-lg font-semibold text-text-primary">
                      {selectedDeviceStatusQuery.data ? DEVICE_STATUS_LABELS[selectedDeviceStatusQuery.data.status] : DEVICE_STATUS_LABELS[selectedDevice.status]}
                    </p>
                  </div>
                  <Badge tone={badgeToneForDeviceStatus(selectedDeviceStatusQuery.data?.status ?? selectedDevice.status)} dot>
                    {(selectedDeviceStatusQuery.data?.status ?? selectedDevice.status).toUpperCase()}
                  </Badge>
                </div>
                <p className="mt-3 text-sm text-text-secondary">
                  Last seen {selectedDeviceStatusQuery.data?.last_seen ? formatTimeAgo(selectedDeviceStatusQuery.data.last_seen) : selectedDevice.last_seen ? formatTimeAgo(selectedDevice.last_seen) : 'never'}.
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-page/60 p-4">
                <p className="label-muted">MAC address</p>
                <p className="mt-2 font-data text-sm text-text-primary">{selectedDevice.mac_address}</p>
              </div>
              <div className="rounded-2xl border border-border bg-page/60 p-4">
                <p className="label-muted">Active sensors</p>
                <p className="mt-2 text-2xl font-semibold text-text-primary">{sensors.filter((sensor) => sensor.is_active).length}</p>
              </div>
            </div>
          ) : (
            <EmptyState title="No device selected" description="Select a device to inspect its current connection state and sensor count." />
          )}
        </Card>
      </div>

      <Card
        title="Measurement Tools"
        eyebrow={selectedSensor ? `${SENSOR_LABELS[selectedSensor.sensor_type]} sensor` : 'Choose a sensor'}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" leadingIcon={<Download className="h-4 w-4" />} onClick={handleExportMeasurements} disabled={!selectedSensorId}>
              Export CSV
            </Button>
            <Button leadingIcon={<Activity className="h-4 w-4" />} onClick={openMeasurementModal} disabled={!selectedSensorId}>
              Add Reading
            </Button>
          </div>
        }
      >
        {selectedSensor ? (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-border bg-page/60 p-4">
                <p className="label-muted">Selected sensor</p>
                <p className="mt-2 text-sm font-medium text-text-primary">{SENSOR_LABELS[selectedSensor.sensor_type]}</p>
                <p className="mt-1 text-xs text-text-secondary">{selectedSensor.unit}</p>
              </div>
              <div className="rounded-2xl border border-border bg-page/60 p-4">
                <p className="label-muted">Latest value</p>
                <p className="mt-2 text-sm font-medium text-text-primary">
                  {latestMeasurementBySensorId.get(selectedSensor.id)
                    ? formatSensorValue(
                        selectedSensor.sensor_type,
                        latestMeasurementBySensorId.get(selectedSensor.id)?.value,
                        selectedSensor.unit,
                      )
                    : 'No readings yet'}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-page/60 p-4">
                <p className="label-muted">Recent anomalies</p>
                <p className="mt-2 text-sm font-medium text-text-primary">
                  {recentMeasurements.filter((measurement) => measurement.is_anomaly).length} flagged
                </p>
              </div>
            </div>

            {recentMeasurements.length ? (
              <div className="overflow-x-auto">
                <table className="min-w-full border-separate border-spacing-0">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-[0.18em] text-text-muted">
                      <th className="px-4 py-3">Value</th>
                      <th className="px-4 py-3">Measured At</th>
                      <th className="px-4 py-3">Anomaly</th>
                      <th className="px-4 py-3">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentMeasurements.map((measurement) => (
                      <tr key={measurement.id} className="border-b border-border">
                        <td className="px-4 py-4 font-data text-sm text-text-primary">
                          {formatSensorValue(selectedSensor.sensor_type, measurement.value, selectedSensor.unit)}
                        </td>
                        <td className="px-4 py-4 text-sm text-text-secondary">{formatDate(measurement.measured_at, 'dd MMM yyyy, HH:mm')}</td>
                        <td className="px-4 py-4">
                          <Badge tone={measurement.is_anomaly ? 'critical' : 'success'}>{measurement.is_anomaly ? 'Flagged' : 'Normal'}</Badge>
                        </td>
                        <td className="px-4 py-4 text-sm text-text-secondary">{measurement.anomaly_score !== null ? formatNumber(measurement.anomaly_score, 2) : '--'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No measurements yet" description="Log a manual reading or wait for MQTT traffic to populate the history table." />
            )}
          </div>
        ) : (
          <EmptyState title="No sensor selected" description="Choose a sensor above to review history, export CSV, or log a manual reading." />
        )}
      </Card>

      <Modal
        open={deviceModalOpen}
        onClose={() => {
          setDeviceModalOpen(false);
          setEditingDevice(null);
        }}
        title={editingDevice ? 'Edit Device' : 'Create Device'}
        description="Devices are the hardware entrypoint that binds a MAC address to a site and its sensors."
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => {
                setDeviceModalOpen(false);
                setEditingDevice(null);
              }}
            >
              Cancel
            </Button>
            <Button loading={createDeviceMutation.isPending || updateDeviceMutation.isPending} onClick={handleSaveDevice}>
              {editingDevice ? 'Save device' : 'Create device'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label="Site"
            value={deviceDraft.site_id}
            onChange={(event) => setDeviceDraft((current) => ({ ...current, site_id: String(event.target.value) }))}
            options={siteOptions}
            placeholder="Select site"
          />
          <Input
            label="Device name"
            value={deviceDraft.device_name}
            onChange={(event) => setDeviceDraft((current) => ({ ...current, device_name: event.target.value }))}
          />
          <Input
            label="MAC address"
            value={deviceDraft.mac_address}
            onChange={(event) => setDeviceDraft((current) => ({ ...current, mac_address: event.target.value }))}
            placeholder="AA:BB:CC:DD:EE:FF"
          />
          {editingDevice ? (
            <Select
              label="Operational status"
              value={deviceDraft.status}
              onChange={(event) => setDeviceDraft((current) => ({ ...current, status: event.target.value as DeviceStatus }))}
              options={[
                { label: 'Online', value: 'online' },
                { label: 'Offline', value: 'offline' },
                { label: 'Maintenance', value: 'maintenance' },
              ]}
            />
          ) : null}
        </div>
      </Modal>

      <Modal
        open={sensorModalOpen}
        onClose={() => {
          setSensorModalOpen(false);
          setEditingSensor(null);
        }}
        title={editingSensor ? 'Edit Sensor' : 'Create Sensor'}
        description="Sensors define the range, unit, and active state used by measurements, alerts, and predictions."
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => {
                setSensorModalOpen(false);
                setEditingSensor(null);
              }}
            >
              Cancel
            </Button>
            <Button loading={createSensorMutation.isPending || updateSensorMutation.isPending} onClick={handleSaveSensor}>
              {editingSensor ? 'Save sensor' : 'Create sensor'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label="Device"
            value={sensorDraft.device_id}
            onChange={(event) => setSensorDraft((current) => ({ ...current, device_id: String(event.target.value) }))}
            options={deviceOptions}
            placeholder="Select device"
          />
          <Select
            label="Sensor type"
            value={sensorDraft.sensor_type}
            onChange={(event) => {
              const nextSensorType = event.target.value as SensorType;
              setSensorDraft((current) => ({
                ...current,
                sensor_type: nextSensorType,
                unit: current.unit === SENSOR_UNITS[current.sensor_type] ? SENSOR_UNITS[nextSensorType] : current.unit,
              }));
            }}
            options={[
              { label: 'CO2', value: 'CO2' },
              { label: 'Temperature', value: 'temperature' },
              { label: 'Humidity', value: 'humidity' },
            ]}
          />
          <Input
            label="Unit"
            value={sensorDraft.unit}
            onChange={(event) => setSensorDraft((current) => ({ ...current, unit: event.target.value }))}
            hint="Typical units: ppm, C, %"
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              type="number"
              label="Minimum range"
              value={sensorDraft.min_range}
              onChange={(event) => setSensorDraft((current) => ({ ...current, min_range: event.target.value }))}
            />
            <Input
              type="number"
              label="Maximum range"
              value={sensorDraft.max_range}
              onChange={(event) => setSensorDraft((current) => ({ ...current, max_range: event.target.value }))}
            />
          </div>
          <Toggle
            checked={sensorDraft.is_active}
            onCheckedChange={(checked) => setSensorDraft((current) => ({ ...current, is_active: checked }))}
            label="Sensor active"
          />
        </div>
      </Modal>

      <Modal
        open={measurementModalOpen}
        onClose={() => setMeasurementModalOpen(false)}
        title="Log Manual Measurement"
        description="Use this tool for testing, backfilling, or validating alert and prediction workflows without waiting for MQTT traffic."
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="ghost" onClick={() => setMeasurementModalOpen(false)}>
              Cancel
            </Button>
            <Button loading={createMeasurementMutation.isPending} onClick={handleCreateMeasurement}>
              Save reading
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label="Sensor"
            value={measurementDraft.sensor_id}
            onChange={(event) => setMeasurementDraft((current) => ({ ...current, sensor_id: String(event.target.value) }))}
            options={sensorOptions}
            placeholder="Select sensor"
          />
          <Input
            type="number"
            label="Value"
            value={measurementDraft.value}
            onChange={(event) => setMeasurementDraft((current) => ({ ...current, value: event.target.value }))}
          />
          <label className="block space-y-2">
            <span className="text-sm font-medium text-text-primary">Measured at</span>
            <input
              type="datetime-local"
              value={measurementDraft.measured_at}
              onChange={(event) => setMeasurementDraft((current) => ({ ...current, measured_at: event.target.value }))}
              className="h-11 w-full rounded-xl border border-border bg-page px-3 text-sm text-text-primary outline-none transition-colors hover:border-border-hover focus:border-border-hover"
            />
            <p className="text-xs text-text-muted">Leave blank to use the current backend time.</p>
          </label>
        </div>
      </Modal>
    </div>
  );
}
