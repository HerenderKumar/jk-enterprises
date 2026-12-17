/**
 * Run setUpEmail once from the editor after the first upload. It saves where enquiry emails go (Script Property
 * ALERT_EMAIL, only if it isn't set yet), then sends a test email and adds a test row, like testAlert.
 */
function setUpEmail() {
  const properties = PropertiesService.getScriptProperties();
  if (!properties.getProperty('ALERT_EMAIL')) properties.setProperty('ALERT_EMAIL', 'jkcoldstorage.snpt@gmail.com');
  testAlert();
}
