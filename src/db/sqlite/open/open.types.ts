export interface OpenDbOptions {
  /**
   * Opens the file read-only: the connection can neither write nor create a file, and the pragmas
   * that write the header of the file are left out. A WAL file opens read-only only while its
   * `-wal` and `-shm` files are there, which every connection that writes leaves behind.
   */
  readOnly?: boolean
}
