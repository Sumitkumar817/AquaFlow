import { useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { Tabs } from '../components/Tabs';
import { Icon } from '../components/Icon';

const COMPLAINT_TABS = [
  { id: 'list', tabId: 'tab-cmp-list', label: 'My complaints' },
  { id: 'new', tabId: 'tab-cmp-new', label: 'New complaint' },
];

function statusTagClass(status) {
  if (status === 'Resolved') return 'tag-resolved';
  if (status === 'In progress') return 'tag-progress';
  return 'tag-open';
}

export function ComplaintsPage({ complaints, onAddComplaint }) {
  const [activeTab, setActiveTab] = useState('list');
  const [description, setDescription] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [pinLabel, setPinLabel] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    setPhotoName(file ? file.name : '');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = description.trim();
    if (trimmed) {
      const dateStr = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
      });
      onAddComplaint({
        id: Date.now(),
        description: trimmed,
        date: dateStr,
        status: 'Open',
      });
      setDescription('');
      setPhotoName('');
      setPinLabel('');
    }
    setSubmittedNotice(true);
  };

  return (
    <main className="page">
      <PageHeader section="Complaints" title="My complaints">
        Track everything you&apos;ve reported, or{' '}
        <button
          type="button"
          className="inline-btn pink"
          onClick={() => {
            setActiveTab('new');
            setSubmittedNotice(false);
          }}
        >
          file a new one
        </button>{' '}
        in under a minute.
      </PageHeader>

      <div className="wrap blocks">
        <div className="row mb">
          <Tabs
            ariaLabel="Complaints sections"
            tabs={COMPLAINT_TABS}
            activeId={activeTab}
            onChange={setActiveTab}
            className="mb-0"
          />
          <button
            type="button"
            className="btn btn-pink btn-sm"
            onClick={() => {
              setActiveTab('new');
              setSubmittedNotice(false);
            }}
          >
            <Icon name="plus" />
            New complaint
          </button>
        </div>

        <div
          role="tabpanel"
          aria-labelledby="tab-cmp-list"
          hidden={activeTab !== 'list'}
        >
          <div
            className="tbl-wrap"
            tabIndex={0}
            role="region"
            aria-label="My submitted complaints"
          >
            <table>
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Photo</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {complaints.map((item) => (
                  <tr key={item.id}>
                    <td data-label="Description">{item.description}</td>
                    <td data-label="Photo">
                      <Icon name="image" className="photo-ico" />
                    </td>
                    <td data-label="Date">{item.date}</td>
                    <td data-label="Status">
                      <span className={`tag ${statusTagClass(item.status)}`}>
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div
          role="tabpanel"
          aria-labelledby="tab-cmp-new"
          hidden={activeTab !== 'new'}
        >
          <div className="grid g2">
            <form
              className="card"
              onSubmit={handleSubmit}
              aria-labelledby="cmp-form-heading"
            >
              <h3 id="cmp-form-heading" className="flush">
                <Icon name="pen" />
                Describe the problem
              </h3>
              <div className="field">
                <label htmlFor="cmp-description">Description</label>
                <textarea
                  id="cmp-description"
                  name="description"
                  rows={4}
                  placeholder="e.g. Water leaking from the junction near the park gate since this morning…"
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setSubmittedNotice(false);
                  }}
                />
              </div>
              <div className="field">
                <span className="field-label" id="cmp-photo-label">
                  Photo (uploaded to Cloudinary)
                </span>
                <label
                  className="upload-zone"
                  htmlFor="cmp-photo"
                  aria-labelledby="cmp-photo-label"
                >
                  <Icon name="camera" />
                  <b style={{ color: 'var(--forest)' }}>Attach a photo</b>
                  <br />
                  <small>JPG or PNG, helps admins resolve faster</small>
                  {photoName && (
                    <span className="file-name">Selected: {photoName}</span>
                  )}
                  <input
                    id="cmp-photo"
                    type="file"
                    accept="image/*"
                    className="visually-hidden"
                    onChange={handlePhotoChange}
                  />
                </label>
              </div>
              <button type="submit" className="btn btn-pink">
                <Icon name="paper-plane" />
                Submit complaint
              </button>
              <div role="status" aria-live="polite">
                {submittedNotice && (
                  <p className="status-msg">
                    <Icon name="circle-check" /> <b>Complaint submitted</b> —
                    status is now <span className="pink">Open</span>. Track it
                    in &ldquo;My complaints&rdquo;.
                  </p>
                )}
              </div>
            </form>

            <div className="card">
              <h3 className="flush">
                <Icon name="map-location-dot" />
                Pick the location
              </h3>
              <button
                type="button"
                className="map-ph"
                onClick={() => setPinLabel('Pin dropped near selected spot')}
              >
                <Icon name="location-dot" />
                <b>
                  {pinLabel || 'Click on the map to drop a pin'}
                </b>
                <span>or use your current location</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-full mt"
                onClick={() => setPinLabel('Current location pinned (28.6139° N, 77.2090° E)')}
              >
                <Icon name="location-crosshairs" />
                Use my location
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
