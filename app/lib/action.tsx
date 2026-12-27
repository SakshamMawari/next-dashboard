'use server';
import {z} from 'zod';
import postgres from 'postgres';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { error } from 'console';
import { signIn } from '@/app/auth';
import { AuthError } from 'next-auth';

// import currentPage from 'app/dashboard/invoices/page'


const formSchema=z.object({
    id:z.string(),
    customerId:z.string({
    invalid_type_error:'Please select a customer'
    }),
    amount:z.coerce.number().gt(0,{message:'Please enter an amount greater than zero'}),
    status:z.enum(['pending','paid'],{invalid_type_error:'Please select an invoice status'}),
    date:z.string(),
})

// CreateInvoice is ready with zod validation
const CreateInvoice=formSchema.omit({id:true,date:true}) 
// adding state validation while creating form

// Defining State the communication object from server to my client
export type State = {
  errors?: {
    customerId?: string[];
    amount?: string[];
    status?: string[];
  };
  message?: string | null;
};

const sql=postgres(process.env.SUPABASE_POSTGRES_URL!,{ssl:'require'})

export async function createInvoice(prevState:State,formData:FormData){
const validatedFields=CreateInvoice.safeParse({
    customerId:formData.get('customerId'),
    amount:formData.get('amount'),
    status:formData.get('status'),
})
if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: 'Missing Fields. Failed to Create Invoice.',
    };
  }
 
const { customerId, amount, status } = validatedFields.data;
  // Storing value in cents;
const amountInCents=amount*100;
const date=new Date().toISOString().split('T')[0];


await sql`
INSERT INTO invoices (customer_id,amount,status,date) VALUES (${customerId},${amountInCents},${status},${date})`;
// after storing the data we can redirect the data to invoice page
revalidatePath('/app/dashboard/invoices');
redirect('/dashboard/invoices')
} 


// Use Zod to update the expected types

const UpdateInvoice = formSchema.omit({ id: true, date: true });
 
// ...
 

export async function updateInvoice(id: string,prevState:State,formData: FormData) {
  const validatedFields = UpdateInvoice.safeParse({
    customerId: formData.get('customerId'),
    amount: formData.get('amount'),
    status: formData.get('status'),
  });

  if(!validatedFields.success){
    return {
      errors : validatedFields.error.flatten().fieldErrors,
      message: 'Missing fields to edit the invoice'
    }
  }
 const {customerId,amount,status}=validatedFields.data
  const amountInCents = amount * 100;
 
  await sql`
    UPDATE invoices
    SET customer_id = ${customerId}, amount = ${amountInCents}, status = ${status}
    WHERE id = ${id}
  `;
    //   redirect(`/dashboard/error/`);
    //  const currentPage=Number(formData.get('currentPage'))||1
    
    revalidatePath('/dashboard/invoices/');
    redirect(`/dashboard/invoices/`);
}

// Deleting the invoices
export async function deleteInvoice(id: string) {
    // console.log(id);
    
    // throw new Error('Cannot delete the invoice')
 await sql`DELETE FROM invoices WHERE id = ${id} RETURNING id`;
    revalidatePath('/dashboard/invoices');
    // console.log('Delete records',result)
    // redirect(`/dashboard/invoices/`);
}

export async function authenticate(
  prevState: string | undefined,
  formData: FormData,
) {
  try {
    await signIn('credentials', formData);
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case 'CredentialsSignin':
          return 'Invalid credentials.';
        default:
          return 'Something went wrong.';
      }
    }
    throw error;
  }
}