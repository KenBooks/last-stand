import type { Lab, Report } from '../lab';
import type { FlightOptions } from '../crimsonFlight';

export async function crimsonFlight(lab: Lab, command: FlightOptions): Promise<Report> {
  const { flight } = await import('../crimsonFlight');
  return flight(lab, command);
}
